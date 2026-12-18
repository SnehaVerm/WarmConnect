import jwt from "jsonwebtoken";
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { dynamoDB } from "../config/dynamodb.js";

export const protect = async (req, res, next) => {
    try {
        const token = req.cookies?.warmconnect_token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Please login first"
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        const result = await dynamoDB.send(
            new GetCommand({
                TableName: "Users",
                Key: {
                    userId: decoded.userId
                },
                ConsistentRead: true
            })
        );

        if (!result.Item) {
            return res.status(401).json({
                success: false,
                message: "User not found"
            });
        }

        const { password, ...safeUser } = result.Item;

        req.user = safeUser;

        next();

    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token"
            });
        }

        console.error("Authentication Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Role-based authorization
export const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }

        next();
    };
};