import { reserve } from '../services/allocationService.js';

export async function createClaim(req, res) {
  try {
    const result = await reserve(req.user.userId, req.body, req.get('Idempotency-Key'));
    res.status(result.replayed ? 200 : 201).json({ success:true, ...result });
  } catch (e) {
    if ([400,404,409].includes(e.status)) return res.status(e.status).json({ success:false, message:e.message });
    console.error('Reservation failed', e);
    res.status(500).json({ success:false, message:'Reservation failed. Check local database setup.' });
  }
}
