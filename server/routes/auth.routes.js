import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';
import { registerDto, loginDto } from '../dto/auth.request.dto.js';

const router = Router();
router.post('/register', authLimiter, validate(registerDto), c.register);
router.post('/login', authLimiter, validate(loginDto), c.login);
router.post('/logout', c.logout);
router.get('/me', requireAuth, c.me);
export default router;
