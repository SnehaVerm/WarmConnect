import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/authRoutes.js";
import donationRoutes from "./routes/donationRoutes.js";
import shelterRoutes from "./routes/shelterRoutes.js";
import matchingRoutes from "./routes/matchingRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";

const app = express();

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing in .env");
}

// Middleware
app.use(
    cors({
        origin: process.env.CLIENT_URL,
        credentials: true
    })
);

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());


// Home route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "WarmConnect API is running"
    });
});

// Health check
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        status: "Healthy",
        timestamp: new Date().toISOString()
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);



// Donation routes
app.use("/api/donations", donationRoutes);

// Shelter routes
app.use("/api/shelters", shelterRoutes);

app.use("/api/matches", matchingRoutes);

import claimRoutes from "./routes/claimRoutes.js";
app.use("/api/claims", claimRoutes);

import pickupRoutes from "./routes/pickupRoutes.js";
app.use("/api/pickups", pickupRoutes);

import photoRoutes from "./routes/photoRoutes.js";
app.use("/api/profile/photo", photoRoutes);
import notificationRoutes from "./routes/notificationRoutes.js";
app.use("/api/notifications", notificationRoutes);
import publicImpact from "./routes/publicImpact.js";
app.use("/api/public/impact", publicImpact);
app.use("/api/analytics", analyticsRoutes);

export default app;

