import express from "express";

import {
    ScanCommand
} from "@aws-sdk/lib-dynamodb";

import { dynamoDB } from "../config/dynamodb.js";

import { protect } from "../middleware/authMiddleware.js";

import { summarize } from "../services/impact.js";

const router = express.Router();

// Fetch database records
const scanTable = async (tableName) => {
    const items = [];
    let lastKey;

    do {
        const result = await dynamoDB.send(
            new ScanCommand({
                TableName: tableName,
                ConsistentRead: true,
                ExclusiveStartKey: lastKey
            })
        );

        items.push(...(result.Items || []));

        lastKey = result.LastEvaluatedKey;

    } while (lastKey);

    return items;
};

// Impact analytics API
router.get("/", protect, async (req, res) => {
    try {

        const [
            donations,
            requests,
            pickups
        ] = await Promise.all([
            scanTable("Donations"),
            scanTable("ShelterRequests"),
            scanTable("Pickups")
        ]);

        const impact = summarize(
            donations,
            requests,
            pickups
        );

        return res.status(200).json({
            success: true,
            message: "Analytics fetched successfully",
            impact
        });

    } catch (error) {

        console.error("Analytics Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch analytics"
        });
    }
});

export default router;