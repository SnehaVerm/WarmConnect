import { Router } from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { createClaim } from '../controllers/claimController.js';

const router = Router();
router.post('/', protect, authorizeRoles('volunteer'), createClaim);
export default router;
