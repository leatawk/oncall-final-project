import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import * as realtime from '../services/realtime.service.js';

const router = Router();
router.get('/', requireAuth, (req, res) => realtime.connect(req.user.id, req, res));
export default router;
