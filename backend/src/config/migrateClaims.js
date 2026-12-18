import { CreateTableCommand, DescribeTableCommand, ScanCommand, waitUntilTableExists } from '@aws-sdk/client-dynamodb';
import { client } from './dynamodb.js';

const endpoint = await client.config.endpoint?.();
if (!['localhost','127.0.0.1'].includes(endpoint?.hostname) || Number(endpoint.port) !== 8001) {
  throw Error('Expected DynamoDB Local on port 8001. Check dynamodb.js.');
}

async function describe(TableName) {
  try {
    return (await client.send(new DescribeTableCommand({ TableName }))).Table;
  } catch (e) {
    if (e.name !== 'ResourceNotFoundException') throw e;
  }
}

function check(table, key) {
  if (table?.KeySchema.length !== 1 || table.KeySchema[0].AttributeName !== key ||
      !table.AttributeDefinitions.some(a => a.AttributeName === key && a.AttributeType === 'S')) {
    throw Error('Missing table or incompatible partition key: ' + key);
  }
}

for (const [name, key] of Object.entries({
  Donations: 'donationId', ShelterRequests: 'requestId', Pickups: 'pickupId'
})) check(await describe(name), key);

if (await describe('Claims')) {
  const legacy = await client.send(new ScanCommand({ TableName: 'Claims', ConsistentRead: true, Limit: 1 }));
  if (legacy.Items.length) throw Error('Old Claims has records. Stop and reconcile existing claims before switching.');
}

const TableName = 'ClaimsV2';
if (!await describe(TableName)) {
  await client.send(new CreateTableCommand({
    TableName, BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [{ AttributeName: 'claimId', AttributeType: 'S' }],
    KeySchema: [{ AttributeName: 'claimId', KeyType: 'HASH' }]
  }));
  await waitUntilTableExists({ client, maxWaitTime: 60 }, { TableName });
}
check(await describe(TableName), 'claimId');
console.log('ClaimsV2 ready. Original tables preserved.');
