import { ScanCommand } from "@aws-sdk/lib-dynamodb";

import { dynamoDB } from "../config/dynamodb.js";

import {
    calculateMatch
} from "../services/matchingService.js";

const scanTable = async (params) => {
    const items = [];
    let lastKey;

    do {
        const result = await dynamoDB.send(
            new ScanCommand({
                ...params,
                ExclusiveStartKey: lastKey
            })
        );

        items.push(...(result.Items || []));

        lastKey = result.LastEvaluatedKey;

    } while (lastKey);

    return items;
};

export const getSmartMatches = async (req, res) => {
    try {
        const [donations, requests] = await Promise.all([

            scanTable({
                TableName: "Donations",

                FilterExpression:
                    "#status = :available OR #status = :partial",

                ExpressionAttributeNames: {
                    "#status": "status"
                },

                ExpressionAttributeValues: {
                    ":available": "Available",
                    ":partial": "Partially Allocated"
                }
            }),

            scanTable({
                TableName: "ShelterRequests",

                FilterExpression:
                    "(#status = :pending OR #status = :partial) AND remainingQuantity > :zero",

                ExpressionAttributeNames: {
                    "#status": "status"
                },

                ExpressionAttributeValues: {
                    ":pending": "Pending",
                    ":partial": "Partially Fulfilled",
                    ":zero": 0
                }
            })
        ]);

        const matches = [];

        for (const donation of donations) {
            for (const request of requests) {

                const match = calculateMatch(
                    donation,
                    request
                );

                if (match) {
                    matches.push(match);
                }
            }
        }

        matches.sort(
            (a, b) => b.matchScore - a.matchScore
        );

        return res.status(200).json({
            success: true,
            message: "Smart matches generated successfully",
            totalDonations: donations.length,
            totalRequests: requests.length,
            totalMatches: matches.length,
            matches
        });

    } catch (error) {
        console.error("Matching Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate smart matches"
        });
    }
};