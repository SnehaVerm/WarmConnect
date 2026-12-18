import { Router } from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { myPickups, advance } from '../services/pickupService.js';

const router = Router();
router.use(protect,authorizeRoles('volunteer','shelter'));
function handle(run) {
  return async (req,res) => {
    try {
      res.json({ success:true, ...await run(req) });
    } catch (e) {
      if ([400,403,404,409].includes(e.status)) return res.status(e.status).json({success:false,message:e.message});
      console.error('Pickup error',e);
      res.status(500).json({success:false,message:'Unable to process pickup'});
    }
  };
}
router.get('/my',handle(async req=>({pickups:await myPickups(req.user)})));
router.post('/:id/:action',handle(async req=>({pickup:await advance(req.user,req.params.id,req.params.action)})));
export default router;
