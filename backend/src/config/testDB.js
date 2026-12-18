import { ListTablesCommand } from "@aws-sdk/client-dynamodb";
import { client } from "./dynamodb.js";

const testConnection = async () => {
    try {
        const response = await client.send(
            new ListTablesCommand({})
        );

        console.log("DynamoDB Connected Successfully!");
        console.log("Available Tables:", response.TableNames);
    } catch (error) {
        console.error("Connection Failed:", error.message);
        process.exitCode = 1;
    }
};

testConnection();