// Customer <-> business messages. Only the two participants of a conversation can read or write it.
import { Router } from 'express';
import * as c from '../controllers/chat.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamDto } from '../dto/location.request.dto.js';
import { startConversationDto, messageDto, readDto, messagesQueryDto } from '../dto/chat.request.dto.js';

const router = Router();
router.use(requireAuth, requireRole('customer', 'provider'));
router.get('/', c.list);
router.get('/unread-count', c.unreadCount);
router.post('/', validate(startConversationDto), c.start);
router.get('/:id', validate(idParamDto, 'params'), validate(messagesQueryDto, 'query'), c.get);
router.post('/:id/messages', validate(idParamDto, 'params'), validate(messageDto), c.send);
router.post('/:id/read', validate(idParamDto, 'params'), validate(readDto), c.markRead);
export default router;
