import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';
import { registerValidator, loginValidator } from '../validators/auth.validator.js';

const router = Router();
router.post('/register', authLimiter, validate(registerValidator), c.register);
router.post('/login', authLimiter, validate(loginValidator), c.login);
router.post('/logout', c.logout);
router.get('/me', requireAuth, c.me);
export default router;
