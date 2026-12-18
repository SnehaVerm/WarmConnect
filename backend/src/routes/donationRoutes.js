import express from "express";

import {
    createDonation,
    getAllDonations,
    getMyDonations,
    getDonationById,
    updateDonation,
    cancelDonation
} from "../controllers/donationController.js";

import {
    protect,
    authorizeRoles
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All donation routes require authentication
router.use(protect);

// Create donation
router.post(
    "/",
    authorizeRoles("donor"),
    createDonation
);

// Available donations
router.get("/", getAllDonations);

// My donations
router.get(
    "/my",
    authorizeRoles("donor"),
    getMyDonations
);

// Donation details
router.get("/:id", getDonationById);

// Update donation
router.put(
    "/:id",
    authorizeRoles("donor"),
    updateDonation
);

// Cancel donation
router.delete(
    "/:id",
    authorizeRoles("donor"),
    cancelDonation
);

export default router;