import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import {
    PutCommand,
    GetCommand
} from "@aws-sdk/lib-dynamodb";

import { dynamoDB } from "../config/dynamodb.js";
import generateToken from "../utils/generateToken.js";

// Generate consistent user ID from email
const getUserId = (email) => {
    return createHash("sha256")
        .update(email)
        .digest("hex");
};

// Signup
export const signup = async (req, res) => {
    try {
        const { name, email, password, role, city } = req.body || {};

        if (
            ![name, email, password, role, city].every(
                (field) =>
                    typeof field === "string" && field.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Invalid email address"
            });
        }

        const allowedRoles = ["donor", "volunteer", "shelter"];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user role"
            });
        }

        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters and at most 72 bytes"
            });
        }

        const userId = getUserId(normalizedEmail);

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = {
            userId,
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role,
            city: city.trim(),
            createdAt: new Date().toISOString()
        };

        await dynamoDB.send(
            new PutCommand({
                TableName: "Users",
                Item: user,
                ConditionExpression: "attribute_not_exists(userId)"
            })
        );

        generateToken(res, userId);

        const { password: _, ...safeUser } = user;

        return res.status(201).json({
            success: true,
            message: "Account created successfully",
            user: safeUser
        });

    } catch (error) {
        if (error.name === "ConditionalCheckFailedException") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        console.error("Signup Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Login
export const login = async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const userId = getUserId(email.trim().toLowerCase());

        const result = await dynamoDB.send(
            new GetCommand({
                TableName: "Users",
                Key: { userId },
                ConsistentRead: true
            })
        );

        const user = result.Item;

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        generateToken(res, user.userId);

        const { password: _, ...safeUser } = user;

        return res.status(200).json({
            success: true,
            message: "Login successful",
            user: safeUser
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Logout
export const logout = (req, res) => {
    res.clearCookie("warmconnect_token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    });

    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    });
};

// Current logged-in user
export const getMe = (req, res) => {
    return res.status(200).json({
        success: true,
        user: req.user
    });
};