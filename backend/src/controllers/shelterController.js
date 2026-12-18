import { randomUUID } from "node:crypto";

import {
    PutCommand,
    GetCommand,
    ScanCommand,
    UpdateCommand
} from "@aws-sdk/lib-dynamodb";

import { dynamoDB } from "../config/dynamodb.js";

const TABLE_NAME = "ShelterRequests";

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

const priorityScore = {
    Critical: 4,
    High: 3,
    Medium: 2,
    Low: 1
};

// Validate shelter request
const validateRequest = (body = {}) => {
    const {
        shelterName,
        category,
        quantity,
        priority,
        city,
        address,
        description = ""
    } = body;

    const requiredFields = [
        shelterName,
        category,
        priority,
        city,
        address
    ];

    if (
        !requiredFields.every(
            field =>
                typeof field === "string" &&
                field.trim()
        )
    ) {
        return "All required fields must be provided";
    }

    if (!allowedCategories.includes(category)) {
        return "Invalid category";
    }

    if (!Object.hasOwn(priorityScore, priority)) {
        return "Invalid priority level";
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
        shelterName.length > 120 ||
        city.length > 100 ||
        address.length > 300 ||
        description.length > 1000
    ) {
        return "Invalid field length";
    }

    return null;
};

// Extract allowed fields
const getRequestFields = (body) => ({
    shelterName: body.shelterName.trim(),
    category: body.category,
    quantity: body.quantity,
    priority: body.priority,
    city: body.city.trim(),
    address: body.address.trim(),
    description: (body.description || "").trim()
});

// Hide sensitive details
const publicRequest = (request) => {
    const {
        address,
        shelterId,
        ...safeRequest
    } = request;

    return safeRequest;
};

// Scan and sort requests
const scanRequests = async (params) => {
    const requests = [];
    let lastKey;

    do {
        const result = await dynamoDB.send(
            new ScanCommand({
                TableName: TABLE_NAME,
                ...params,
                ExclusiveStartKey: lastKey
            })
        );

        requests.push(...(result.Items || []));

        lastKey = result.LastEvaluatedKey;

    } while (lastKey);

    return requests.sort((a, b) => {
        const priorityDifference =
            priorityScore[b.priority] -
            priorityScore[a.priority];

        if (priorityDifference !== 0) {
            return priorityDifference;
        }

        return new Date(a.createdAt) -
            new Date(b.createdAt);
    });
};

// 1. Create Shelter Request
export const createRequest = async (req, res) => {
    try {
        const error = validateRequest(req.body || {});

        if (error) {
            return res.status(400).json({
                success: false,
                message: error
            });
        }

        const now = new Date().toISOString();

        const request = {
            requestId: randomUUID(),
            shelterId: req.user.userId,

            ...getRequestFields(req.body),

            remainingQuantity: req.body.quantity,
            reservedQuantity: 0,
            fulfilledQuantity: 0,

            status: "Pending",
            version: 1,

            createdAt: now,
            updatedAt: now
        };

        await dynamoDB.send(
            new PutCommand({
                TableName: TABLE_NAME,
                Item: request,
                ConditionExpression:
                    "attribute_not_exists(requestId)"
            })
        );

        return res.status(201).json({
            success: true,
            message: "Shelter request created successfully",
            request
        });

    } catch (error) {
        console.error("Create Request Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create shelter request"
        });
    }
};

// 2. Get All Active Requests
export const getAllRequests = async (req, res) => {
    try {
        const requests = await scanRequests({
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
        });

        return res.status(200).json({
            success: true,
            count: requests.length,
            requests: requests.map(publicRequest)
        });

    } catch (error) {
        console.error("Get Requests Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch shelter requests"
        });
    }
};

// 3. Get My Shelter Requests
export const getMyRequests = async (req, res) => {
    try {
        const requests = await scanRequests({
            FilterExpression:
                "shelterId = :shelterId",

            ExpressionAttributeValues: {
                ":shelterId": req.user.userId
            }
        });

        return res.status(200).json({
            success: true,
            count: requests.length,
            requests
        });

    } catch (error) {
        console.error("My Requests Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch your requests"
        });
    }
};

// 4. Get Single Request
export const getRequestById = async (req, res) => {
    try {
        const result = await dynamoDB.send(
            new GetCommand({
                TableName: TABLE_NAME,

                Key: {
                    requestId: req.params.id
                },

                ConsistentRead: true
            })
        );

        const request = result.Item;

        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Request not found"
            });
        }

        const isOwner =
            request.shelterId === req.user.userId;

        const activeStatuses = [
            "Pending",
            "Partially Fulfilled"
        ];

        if (
            !isOwner &&
            (!activeStatuses.includes(request.status) ||
             request.remainingQuantity <= 0)
        ) {
            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }

        return res.status(200).json({
            success: true,
            request: isOwner
                ? request
                : publicRequest(request)
        });

    } catch (error) {
        console.error("Request Details Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch request"
        });
    }
};

// 5. Update Shelter Request
export const updateRequest = async (req, res) => {
    try {
        const error = validateRequest(req.body || {});

        if (error) {
            return res.status(400).json({
                success: false,
                message: error
            });
        }

        if (
            !Number.isInteger(req.body.version) ||
            req.body.version < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid request version is required"
            });
        }

        const fields = getRequestFields(req.body);

        const result = await dynamoDB.send(
            new UpdateCommand({
                TableName: TABLE_NAME,

                Key: {
                    requestId: req.params.id
                },

                UpdateExpression: `
                    SET shelterName = :name,
                        #category = :category,
                        #quantity = :quantity,
                        remainingQuantity = :quantity,
                        #priority = :priority,
                        #city = :city,
                        #address = :address,
                        #description = :description,
                        updatedAt = :now,
                        #version = #version + :one
                `,

                ConditionExpression: `
                    shelterId = :shelterId AND
                    #status = :pending AND
                    reservedQuantity = :zero AND
                    fulfilledQuantity = :zero AND
                    #version = :version
                `,

                ExpressionAttributeNames: {
                    "#category": "category",
                    "#quantity": "quantity",
                    "#priority": "priority",
                    "#city": "city",
                    "#address": "address",
                    "#description": "description",
                    "#status": "status",
                    "#version": "version"
                },

                ExpressionAttributeValues: {
                    ":name": fields.shelterName,
                    ":category": fields.category,
                    ":quantity": fields.quantity,
                    ":priority": fields.priority,
                    ":city": fields.city,
                    ":address": fields.address,
                    ":description": fields.description,
                    ":now": new Date().toISOString(),
                    ":shelterId": req.user.userId,
                    ":pending": "Pending",
                    ":zero": 0,
                    ":one": 1,
                    ":version": req.body.version
                },

                ReturnValues: "ALL_NEW"
            })
        );

        return res.status(200).json({
            success: true,
            message: "Request updated successfully",
            request: result.Attributes
        });

    } catch (error) {
        if (
            error.name ===
            "ConditionalCheckFailedException"
        ) {
            return res.status(409).json({
                success: false,
                message:
                    "Request unavailable, already changed or not editable"
            });
        }

        console.error("Update Request Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update request"
        });
    }
};

// 6. Cancel Shelter Request
export const cancelRequest = async (req, res) => {
    try {
        const result = await dynamoDB.send(
            new UpdateCommand({
                TableName: TABLE_NAME,

                Key: {
                    requestId: req.params.id
                },

                UpdateExpression: `
                    SET #status = :cancelled,
                        updatedAt = :now,
                        #version = #version + :one
                `,

                ConditionExpression: `
                    shelterId = :shelterId AND
                    #status = :pending AND
                    reservedQuantity = :zero AND
                    fulfilledQuantity = :zero
                `,

                ExpressionAttributeNames: {
                    "#status": "status",
                    "#version": "version"
                },

                ExpressionAttributeValues: {
                    ":cancelled": "Cancelled",
                    ":pending": "Pending",
                    ":now": new Date().toISOString(),
                    ":shelterId": req.user.userId,
                    ":zero": 0,
                    ":one": 1
                },

                ReturnValues: "ALL_NEW"
            })
        );

        return res.status(200).json({
            success: true,
            message: "Request cancelled successfully",
            request: result.Attributes
        });

    } catch (error) {
        if (
            error.name ===
            "ConditionalCheckFailedException"
        ) {
            return res.status(409).json({
                success: false,
                message:
                    "Only your own unallocated pending requests can be cancelled"
            });
        }

        console.error("Cancel Request Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to cancel request"
        });
    }
};