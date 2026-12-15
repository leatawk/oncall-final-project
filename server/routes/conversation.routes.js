// Customer <-> business messages. Only the two participants of a conversation can read or write it.
import { Router } from 'express';
import * as c from '../controllers/chat.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamValidator } from '../validators/location.validator.js';
import { startConversationValidator, messageValidator, readValidator, messagesQueryValidator } from '../validators/chat.validator.js';

const router = Router();
router.use(requireAuth, requireRole('customer', 'provider'));
router.get('/', c.list);
router.get('/unread-count', c.unreadCount);
router.post('/', validate(startConversationValidator), c.start);
router.get('/:id', validate(idParamValidator, 'params'), validate(messagesQueryValidator, 'query'), c.get);
router.post('/:id/messages', validate(idParamValidator, 'params'), validate(messageValidator), c.send);
router.post('/:id/read', validate(idParamValidator, 'params'), validate(readValidator), c.markRead);
export default router;
