import {
    CreateTableCommand,
    ListTablesCommand,
    waitUntilTableExists
} from "@aws-sdk/client-dynamodb";

import { client } from "./dynamodb.js";

const tables = [
    { name: "Users", key: "userId" },
    { name: "Donations", key: "donationId" },
    { name: "ShelterRequests", key: "requestId" },
    { name: "Pickups", key: "pickupId" },
    { name: "Claims", key: "donationId" }
];

const createTables = async () => {
    try {
        const existing = await client.send(
            new ListTablesCommand({})
        );

        for (const table of tables) {
            if (existing.TableNames.includes(table.name)) {
                console.log(`${table.name} already exists`);
                continue;
            }

            await client.send(
                new CreateTableCommand({
                    TableName: table.name,

                    AttributeDefinitions: [
                        {
                            AttributeName: table.key,
                            AttributeType: "S"
                        }
                    ],

                    KeySchema: [
                        {
                            AttributeName: table.key,
                            KeyType: "HASH"
                        }
                    ],

                    BillingMode: "PAY_PER_REQUEST"
                })
            );

            await waitUntilTableExists(
                { client, maxWaitTime: 60 },
                { TableName: table.name }
            );

            console.log(`${table.name} created successfully`);
        }

        console.log("\nAll WarmConnect tables are ready!");
    } catch (error) {
        console.error("Error creating tables:", error);
        process.exitCode = 1;
    }
};

createTables();