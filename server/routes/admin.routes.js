// Administrators only: business verification and review moderation.
import { Router } from 'express';
import * as c from '../controllers/admin.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamDto } from '../dto/location.request.dto.js';
import { providerListDto, providerStatusDto, reviewListDto, reviewVisibilityDto } from '../dto/admin.request.dto.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));
router.get('/providers', validate(providerListDto, 'query'), c.providers);
router.post('/providers/:id/status', validate(idParamDto, 'params'), validate(providerStatusDto), c.setProviderStatus);
router.get('/reviews', validate(reviewListDto, 'query'), c.reviews);
router.post('/reviews/:id/visibility', validate(idParamDto, 'params'), validate(reviewVisibilityDto), c.setReviewHidden);
export default router;
