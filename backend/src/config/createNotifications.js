import {
  CreateTableCommand,
  DescribeTableCommand,
  waitUntilTableExists,
} from "@aws-sdk/client-dynamodb";
import { client } from "./dynamodb.js";
const target = await client.config.endpoint?.();
if (
  !["127.0.0.1", "localhost"].includes(target?.hostname) ||
  Number(target.port) !== 8001
)
  throw Error("Expected DynamoDB Local on port 8001");
const TableName = "NotificationReads";
try {
  await client.send(
    new CreateTableCommand({
      TableName,
      BillingMode: "PAY_PER_REQUEST",
      KeySchema: [{ AttributeName: "userId", KeyType: "HASH" }],
      AttributeDefinitions: [{ AttributeName: "userId", AttributeType: "S" }],
    }),
  );
} catch (error) {
  if (error.name !== "ResourceInUseException") throw error;
}
await waitUntilTableExists(
  { client, maxWaitTime: 30, minDelay: 1, maxDelay: 3 },
  { TableName },
);
const { Table } = await client.send(new DescribeTableCommand({ TableName }));
if (
  Table.KeySchema.length !== 1 ||
  Table.KeySchema[0].AttributeName !== "userId" ||
  !Table.AttributeDefinitions.some(
    (a) => a.AttributeName === "userId" && a.AttributeType === "S",
  )
)
  throw Error("Unexpected NotificationReads schema");
console.log("NotificationReads ready");
