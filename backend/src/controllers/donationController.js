import { randomUUID } from "node:crypto";

import {
    PutCommand,
    GetCommand,
    ScanCommand,
    UpdateCommand
} from "@aws-sdk/lib-dynamodb";

import { dynamoDB } from "../config/dynamodb.js";

const TABLE_NAME = "Donations";

const allowedCategories = [
    "Blankets",
    "Sweaters",
    "Jackets",
    "Gloves",
    "Socks",
    "Shoes",
    "Winter Kits",
    "Other"
];

const allowedConditions = [
    "New",
    "Like New",
    "Good"
];

// Validate donation details
const validateDonation = (body = {}) => {
    const {
        title,
        category,
        quantity,
        condition,
        city,
        pickupAddress,
        description = ""
    } = body;

    const requiredFields = [
        title,
        category,
        condition,
        city,
        pickupAddress
    ];

    if (
        !requiredFields.every(
            field => typeof field === "string" && field.trim()
        )
    ) {
        return "All required fields must be provided";
    }

    if (!allowedCategories.includes(category)) {
        return "Invalid donation category";
    }

    if (!allowedConditions.includes(condition)) {
        return "Invalid item condition";
    }

    if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10000
    ) {
        return "Quantity must be between 1 and 10000";
    }

    if (
        typeof description !== "string" ||
        title.length > 120 ||
        description.length > 1000 ||
        city.length > 100 ||
        pickupAddress.length > 300
    ) {
        return "Invalid field length";
    }

    return null;
};

// Extract permitted donation fields
const getDonationFields = (body) => ({
    title: body.title.trim(),
    category: body.category,
    quantity: body.quantity,
    condition: body.condition,
    city: body.city.trim(),
    pickupAddress: body.pickupAddress.trim(),
    description: (body.description || "").trim()
});

// Hide private donation information
const publicDonation = (donation) => {
    const { pickupAddress, donorId, ...safeDonation } = donation;

    return safeDonation;
};

// Read all matching donations
const scanDonations = async (params) => {
    let items = [];
    let lastKey;

    do {
        const result = await dynamoDB.send(
            new ScanCommand({
                TableName: TABLE_NAME,
                ...params,
                ExclusiveStartKey: lastKey
            })
        );

        items.push(...(result.Items || []));
        lastKey = result.LastEvaluatedKey;

    } while (lastKey);

    return items.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
};

// 1. Create Donation
export const createDonation = async (req, res) => {
    try {
        const error = validateDonation(req.body || {});

        if (error) {
            return res.status(400).json({
                success: false,
                message: error
            });
        }

        const now = new Date().toISOString();

        const donation = {
            donationId: randomUUID(),
            donorId: req.user.userId,
            ...getDonationFields(req.body),
            status: "Available",
            createdAt: now,
            updatedAt: now
        };

        await dynamoDB.send(
            new PutCommand({
                TableName: TABLE_NAME,
                Item: donation,
                ConditionExpression:
                    "attribute_not_exists(donationId)"
            })
        );

        return res.status(201).json({
            success: true,
            message: "Donation created successfully",
            donation
        });

    } catch (error) {
        console.error("Create Donation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create donation"
        });
    }
};

// 2. Get Available Donations
export const getAllDonations = async (req, res) => {
    try {
        const donations = await scanDonations({
            FilterExpression: "#status = :status OR #status = :partial",
            ExpressionAttributeNames: {
                "#status": "status"
            },
            ExpressionAttributeValues: {
                ":status": "Available", ":partial": "Partially Allocated"
            }
        });

        return res.status(200).json({
            success: true,
            count: donations.length,
            donations: donations.map(publicDonation)
        });

    } catch (error) {
        console.error("Get Donations Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch donations"
        });
    }
};

// 3. Get My Donations
export const getMyDonations = async (req, res) => {
    try {
        const donations = await scanDonations({
            FilterExpression: "donorId = :donorId",
            ExpressionAttributeValues: {
                ":donorId": req.user.userId
            }
        });

        return res.status(200).json({
            success: true,
            count: donations.length,
            donations
        });

    } catch (error) {
        console.error("My Donations Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch your donations"
        });
    }
};

// 4. Get Single Donation
export const getDonationById = async (req, res) => {
    try {
        const result = await dynamoDB.send(
            new GetCommand({
                TableName: TABLE_NAME,
                Key: {
                    donationId: req.params.id
                },
                ConsistentRead: true
            })
        );

        const donation = result.Item;

        if (!donation) {
            return res.status(404).json({
                success: false,
                message: "Donation not found"
            });
        }

        const isOwner =
            donation.donorId === req.user.userId;

        if (!isOwner && !["Available", "Partially Allocated"].includes(donation.status)) {
            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }

        return res.status(200).json({
            success: true,
            donation: isOwner
                ? donation
                : publicDonation(donation)
        });

    } catch (error) {
        console.error("Donation Details Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch donation"
        });
    }
};

// 5. Update Donation
export const updateDonation = async (req, res) => {
    try {
        const error = validateDonation(req.body || {});

        if (error) {
            return res.status(400).json({
                success: false,
                message: error
            });
        }

        const fields = getDonationFields(req.body);

        const result = await dynamoDB.send(
            new UpdateCommand({
                TableName: TABLE_NAME,

                Key: {
                    donationId: req.params.id
                },

                UpdateExpression: `
                    SET #title = :title,
                        #category = :category,
                        #quantity = :quantity,
                        #condition = :condition,
                        #city = :city,
                        pickupAddress = :address,
                        #description = :description,
                        updatedAt = :updatedAt
                `,

                ConditionExpression:
                    "donorId = :donorId AND #status = :available",

                ExpressionAttributeNames: {
                    "#title": "title",
                    "#category": "category",
                    "#quantity": "quantity",
                    "#condition": "condition",
                    "#city": "city",
                    "#description": "description",
                    "#status": "status"
                },

                ExpressionAttributeValues: {
                    ":title": fields.title,
                    ":category": fields.category,
                    ":quantity": fields.quantity,
                    ":condition": fields.condition,
                    ":city": fields.city,
                    ":address": fields.pickupAddress,
                    ":description": fields.description,
                    ":updatedAt": new Date().toISOString(),
                    ":donorId": req.user.userId,
                    ":available": "Available"
                },

                ReturnValues: "ALL_NEW"
            })
        );

        return res.status(200).json({
            success: true,
            message: "Donation updated successfully",
            donation: result.Attributes
        });

    } catch (error) {
        if (error.name === "ConditionalCheckFailedException") {
            return res.status(409).json({
                success: false,
                message:
                    "You can only update your own available donations"
            });
        }

        console.error("Update Donation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update donation"
        });
    }
};

// 6. Cancel Donation
export const cancelDonation = async (req, res) => {
    try {
        const result = await dynamoDB.send(
            new UpdateCommand({
                TableName: TABLE_NAME,

                Key: {
                    donationId: req.params.id
                },

                UpdateExpression:
                    "SET #status = :cancelled, updatedAt = :now",

                ConditionExpression:
                    "donorId = :donorId AND #status = :available",

                ExpressionAttributeNames: {
                    "#status": "status"
                },

                ExpressionAttributeValues: {
                    ":cancelled": "Cancelled",
                    ":available": "Available",
                    ":donorId": req.user.userId,
                    ":now": new Date().toISOString()
                },

                ReturnValues: "ALL_NEW"
            })
        );

        return res.status(200).json({
            success: true,
            message: "Donation cancelled successfully",
            donation: result.Attributes
        });

    } catch (error) {
        if (error.name === "ConditionalCheckFailedException") {
            return res.status(409).json({
                success: false,
                message:
                    "You can only cancel your own available donations"
            });
        }

        console.error("Cancel Donation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to cancel donation"
        });
    }
};