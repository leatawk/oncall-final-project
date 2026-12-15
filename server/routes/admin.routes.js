// Administrators only: business verification and review moderation.
import { Router } from 'express';
import * as c from '../controllers/admin.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamValidator } from '../validators/location.validator.js';
import { providerListValidator, providerStatusValidator, reviewListValidator, reviewVisibilityValidator } from '../validators/admin.validator.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));
router.get('/providers', validate(providerListValidator, 'query'), c.providers);
router.post('/providers/:id/status', validate(idParamValidator, 'params'), validate(providerStatusValidator), c.setProviderStatus);
router.get('/reviews', validate(reviewListValidator, 'query'), c.reviews);
router.post('/reviews/:id/visibility', validate(idParamValidator, 'params'), validate(reviewVisibilityValidator), c.setReviewHidden);
export default router;
