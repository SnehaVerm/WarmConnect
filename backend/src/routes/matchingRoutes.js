import express from "express";

import {
    getSmartMatches
} from "../controllers/matchingController.js";

import {
    protect
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protect, getSmartMatches);

export default router;