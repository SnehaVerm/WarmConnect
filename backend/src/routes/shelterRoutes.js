import express from "express";

import {
    createRequest,
    getAllRequests,
    getMyRequests,
    getRequestById,
    updateRequest,
    cancelRequest
} from "../controllers/shelterController.js";

import {
    protect,
    authorizeRoles
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

// Create shelter request
router.post(
    "/requests",
    authorizeRoles("shelter"),
    createRequest
);

// Get active requests
router.get("/requests", getAllRequests);

// Get own requests
router.get(
    "/my",
    authorizeRoles("shelter"),
    getMyRequests
);

// Request details
router.get("/requests/:id", getRequestById);

// Update request
router.put(
    "/requests/:id",
    authorizeRoles("shelter"),
    updateRequest
);

// Cancel request
router.delete(
    "/requests/:id",
    authorizeRoles("shelter"),
    cancelRequest
);

export default router;