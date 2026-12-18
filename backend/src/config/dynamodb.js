import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({
    region: "us-east-1",
    endpoint: "http://localhost:8001",
    credentials: {
        accessKeyId: "local",
        secretAccessKey: "local"
    }
});

const dynamoDB = DynamoDBDocumentClient.from(client);

export { client, dynamoDB };