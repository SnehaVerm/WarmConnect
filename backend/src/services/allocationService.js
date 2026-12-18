import { createHash, randomUUID } from 'node:crypto';
import { GetCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDB } from '../config/dynamodb.js';

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function read(TableName, Key) {
  return (await dynamoDB.send(new GetCommand({ TableName, Key, ConsistentRead: true }))).Item;
}

export async function reserve(volunteerId, body, key) {
  const { donationId, requestId, quantity } = body ?? {};
  if (![donationId, requestId, key].every(x => typeof x === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(x))
      || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000) {
    fail(400, 'Provide donationId, requestId, integer quantity and an Idempotency-Key.');
  }
  const claimId = createHash('sha256').update(JSON.stringify([volunteerId,key])).digest('hex');
  async function replay() {
    const claim = await read('ClaimsV2', { claimId });
    if (!claim) return null;
    if (claim.donationId !== donationId || claim.requestId !== requestId || claim.quantity !== quantity) {
      fail(409, 'This key already belongs to another reservation.');
    }
    return { claim, replayed: true };
  }
  const prior = await replay();
  if (prior) return prior;

  const [d,r] = await Promise.all([
    read('Donations', { donationId }), read('ShelterRequests', { requestId })
  ]);
  if (!d || !r) fail(404, 'Donation or request missing.');
  if (d.category !== r.category) fail(400, 'Categories must match.');
  const available = d.remainingQuantity ?? d.quantity;
  if (!['Available','Partially Allocated'].includes(d.status) ||
      !['Pending','Partially Fulfilled'].includes(r.status) ||
      !Number.isSafeInteger(available) || !Number.isSafeInteger(r.remainingQuantity) ||
      quantity > available || quantity > r.remainingQuantity) {
    return await replay() ?? fail(409, 'Stock or demand changed. Refresh matches.');
  }
  const now = new Date().toISOString();
  const pickupId = randomUUID();
  const claim = { claimId, pickupId, volunteerId, donationId, requestId, quantity,
    category: d.category, status: 'Reserved', createdAt: now };
  const left = available - quantity;
  const demand = r.remainingQuantity - quantity;
  // Original donations have no remainingQuantity until the first reservation.
  const stockCheck = d.remainingQuantity === undefined
    ? 'attribute_not_exists(remainingQuantity) AND #qty = :old'
    : 'remainingQuantity = :old';
  const donationNames = { '#s':'status', '#cat':'category' };
  if (d.remainingQuantity === undefined) donationNames['#qty'] = 'quantity';

  try {
    await dynamoDB.send(new TransactWriteCommand({ TransactItems: [
      { Update: {
        TableName:'Donations', Key:{ donationId },
        ConditionExpression: '#s = :before AND #cat = :cat AND updatedAt = :ts AND ' + stockCheck,
        UpdateExpression:'SET remainingQuantity = :left, #s = :after, updatedAt = :now ADD reservedQuantity :n',
        ExpressionAttributeNames: donationNames,
        ExpressionAttributeValues: {
          ':before':d.status, ':cat':d.category, ':ts':d.updatedAt, ':old':available,
          ':left':left, ':after':left ? 'Partially Allocated':'Allocated', ':now':now, ':n':quantity
        }
      }},
      { Update: {
        TableName:'ShelterRequests', Key:{ requestId },
        ConditionExpression:'#s = :before AND #cat = :cat AND #v = :version AND remainingQuantity = :old',
        UpdateExpression:'SET remainingQuantity = :left, #s = :after, updatedAt = :now ADD reservedQuantity :n, #v :one',
        ExpressionAttributeNames:{ '#s':'status', '#cat':'category', '#v':'version' },
        ExpressionAttributeValues:{
          ':before':r.status, ':cat':d.category, ':version':r.version, ':old':r.remainingQuantity,
          ':left':demand, ':after':demand ? r.status:'Reserved', ':now':now, ':n':quantity, ':one':1
        }
      }},
      { Put:{ TableName:'ClaimsV2', Item:claim, ConditionExpression:'attribute_not_exists(claimId)' }},
      { Put:{ TableName:'Pickups', Item:{ ...claim, status:'Assigned' }, ConditionExpression:'attribute_not_exists(pickupId)' }}
    ] }));
    return { claim, replayed:false };
  } catch (e) {
    if (e.name !== 'TransactionCanceledException' && e.name !== 'TransactionConflictException') throw e;
    const previous = await replay();
    if (previous) return previous;
    if (e.CancellationReasons?.some(x => x.Code && !['None','ConditionalCheckFailed','TransactionConflict'].includes(x.Code))) throw e;
    fail(409, 'Concurrent change. Refresh matches and retry with the same key for the same operation.');
  }
}
