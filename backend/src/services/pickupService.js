import { GetCommand, ScanCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDB as db } from '../config/dynamodb.js';

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
async function read(TableName, Key) {
  return (await db.send(new GetCommand({ TableName, Key, ConsistentRead:true }))).Item;
}

// Local demo data sets are small. For production, index pickups by volunteer and shelter.
export async function myPickups(user) {
  const items = [];
  let cursor;
  do {
    const page = await db.send(new ScanCommand({
      TableName:'Pickups', ConsistentRead:true, ExclusiveStartKey:cursor,
      ...(user.role === 'volunteer' ? {
        FilterExpression:'volunteerId = :me', ExpressionAttributeValues:{':me':user.userId}
      } : {})
    }));
    items.push(...page.Items);
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  const results = [];
  const cache = new Map();
  for (const p of items) {
    if (!cache.has(p.requestId)) cache.set(p.requestId, await read('ShelterRequests',{requestId:p.requestId}));
    const r = cache.get(p.requestId);
    if (!r || (user.role === 'shelter' && r.shelterId !== user.userId)) continue;
    const { pickupId, requestId, donationId, status, category, quantity, createdAt, updatedAt } = p;
    const result = { pickupId, requestId, donationId, status, category, quantity, createdAt, updatedAt, shelterName:r.shelterName };
    if (user.role === 'volunteer' && status === 'Assigned') {
      const donation = await read('Donations',{donationId});
      result.pickupAddress = donation?.pickupAddress;
    }
    if (user.role === 'volunteer' && ['Picked Up','In Transit'].includes(status)) result.destination = r.address;
    results.push(result);
  }
  return results.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}

const steps = new Map([
  ['collect', ['Assigned','Reserved','Picked Up']],
  ['dispatch', ['Picked Up','Picked Up','In Transit']],
  ['arrive', ['In Transit','In Transit','Awaiting Confirmation']],
  ['confirm', ['Awaiting Confirmation','Awaiting Confirmation','Delivered']]
]);

export async function advance(user, pickupId, action) {
  if (!steps.has(action)) fail(400,'Unknown action');
  const confirm = action === 'confirm';
  if (user.role !== (confirm ? 'shelter' : 'volunteer')) fail(403,'Wrong role');
  const p = await read('Pickups',{pickupId});
  if (!p) fail(404,'Pickup not found');
  const { claimId, requestId, donationId, volunteerId, quantity:n } = p;
  if (!confirm && volunteerId !== user.userId) fail(403,'Not your pickup');
  const r = confirm ? await read('ShelterRequests',{requestId}) : null;
  if (confirm && r?.shelterId !== user.userId) fail(403,'Not your request');
  const [from, claimFrom, to] = steps.get(action);
  if (p.status !== from) fail(409,'Refresh pickups. This step is unavailable.');
  if (!Number.isSafeInteger(n) || n < 1) fail(409,'Invalid reserved quantity');
  const now = new Date().toISOString();
  function transition(TableName, Key, before, link, value) {
    return { Update:{
      TableName, Key,
      UpdateExpression:'SET #s = :to, updatedAt = :now, #event = :now',
      ConditionExpression:'#s = :from AND #link = :link AND volunteerId = :v AND requestId = :r AND donationId = :d AND #q = :n',
      ExpressionAttributeNames:{'#s':'status','#link':link,'#q':'quantity','#event':action+'At'},
      ExpressionAttributeValues:{':to':to,':now':now,':from':before,':link':value,':v':volunteerId,':r':requestId,':d':donationId,':n':n}
    }};
  }
  const writes = [
    transition('Pickups',{pickupId},from,'claimId',claimId),
    transition('ClaimsV2',{claimId},claimFrom,'pickupId',pickupId)
  ];
  if (confirm) {
    const d = await read('Donations',{donationId});
    if (!d) fail(409,'Missing donation');
    for (const [record, shelter] of [[d,false],[r,true]]) {
      const field = shelter ? 'fulfilledQuantity' : 'deliveredQuantity';
      const done = record[field] ?? 0;
      const left = record.remainingQuantity;
      const reserved = record.reservedQuantity;
      if (![left, reserved, done].every(x=>Number.isSafeInteger(x) && x>=0) ||
          reserved < n || left + reserved + done !== record.quantity) fail(409,'Inventory mismatch');
      let status;
      if (shelter) status = left ? 'Partially Fulfilled' : reserved === n ? 'Fulfilled' : 'Reserved';
      else status = left ? 'Partially Allocated' : reserved === n ? 'Delivered' : 'Allocated';
      writes.push({ Update:{
        TableName:shelter ? 'ShelterRequests':'Donations', Key:shelter ? {requestId}:{donationId},
        UpdateExpression:'SET #s = :s, updatedAt = :now, reservedQuantity = :after, #done = :total' +
          (shelter ? ', #version = :next' : ''),
        ConditionExpression:'remainingQuantity = :left AND reservedQuantity = :reserved AND #q = :q AND ' +
          (record[field] === undefined ? 'attribute_not_exists(#done)' : '#done = :done') +
          (shelter ? ' AND shelterId = :me AND #version = :version' : ''),
        ExpressionAttributeNames:{'#s':'status','#done':field,'#q':'quantity',...(shelter ? {'#version':'version'}:{})},
        ExpressionAttributeValues:{
          ':s':status,':now':now,':after':reserved-n,':total':done+n,':left':left,':reserved':reserved,':q':record.quantity,
          ...(record[field] === undefined ? {} : {':done':done}),
          ...(shelter ? {':me':user.userId,':version':r.version,':next':r.version+1}:{})
        }
      }});
    }
  }
  try {
    await db.send(new TransactWriteCommand({TransactItems:writes}));
  } catch (e) {
    if (e.name === 'TransactionCanceledException' && e.CancellationReasons?.some(x=>['ConditionalCheckFailed','TransactionConflict'].includes(x.Code))) {
      fail(409,'Record changed. Refresh before retrying.');
    }
    throw e;
  }
  return {pickupId,status:to,quantity:n,updatedAt:now};
}
