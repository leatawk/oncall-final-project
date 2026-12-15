import { Router } from 'express';
import * as c from '../controllers/provider.controller.js';
import * as areas from '../controllers/serviceArea.controller.js';
import * as biz from '../controllers/business.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth, optionalAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { searchQueryValidator, profileQueryValidator, reviewsQueryValidator } from '../validators/provider.validator.js';
import { businessProfileValidator, businessServicesValidator, businessHoursValidator, logoValidator } from '../validators/business.validator.js';
import { idParamValidator, serviceAreaValidator } from '../validators/location.validator.js';

const router = Router();
router.get('/search', validate(searchQueryValidator, 'query'), c.search);
router.get('/featured', c.featured);

// The logged-in provider's own coverage areas (declared before /:id)
const own = [requireAuth, requireRole('provider')];
router.get('/me/service-areas', ...own, areas.list);
router.post('/me/service-areas', ...own, validate(serviceAreaValidator), areas.create);
router.put('/me/service-areas/:id', ...own, validate(idParamValidator, 'params'), validate(serviceAreaValidator), areas.update);
router.delete('/me/service-areas/:id', ...own, validate(idParamValidator, 'params'), areas.remove);

// The logged-in provider's own business listing
router.get('/me', ...own, biz.getOwn);
router.put('/me', ...own, validate(businessProfileValidator), biz.updateDetails);
router.put('/me/services', ...own, validate(businessServicesValidator), biz.replaceServices);
router.put('/me/hours', ...own, validate(businessHoursValidator), biz.replaceHours);
router.put('/me/logo', ...own, validate(logoValidator), biz.setLogo);
router.delete('/me/logo', ...own, biz.removeLogo);

// Public listing (owners and administrators may also preview one that is waiting for approval)
router.get('/:id', optionalAuth, validate(idParamValidator, 'params'), validate(profileQueryValidator, 'query'), c.profile);
router.get('/:id/reviews', optionalAuth, validate(idParamValidator, 'params'), validate(reviewsQueryValidator, 'query'), c.reviews);
router.get('/:id/logo', optionalAuth, validate(idParamValidator, 'params'), biz.logo);
export default router;
