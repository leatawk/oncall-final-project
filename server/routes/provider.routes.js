import { Router } from 'express';
import * as c from '../controllers/provider.controller.js';
import * as areas from '../controllers/serviceArea.controller.js';
import * as biz from '../controllers/business.controller.js';
import * as reviews from '../controllers/review.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth, optionalAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { searchQueryDto, profileQueryDto, reviewsQueryDto, featuredQueryDto } from '../dto/provider.request.dto.js';
import { businessProfileDto, businessServicesDto, businessHoursDto, logoDto, autoReplyDto } from '../dto/business.request.dto.js';
import { idParamDto, serviceAreaDto } from '../dto/location.request.dto.js';
import { reviewBodyDto } from '../dto/review.request.dto.js';

const router = Router();
router.get('/search', validate(searchQueryDto, 'query'), c.search);
router.get('/featured', validate(featuredQueryDto, 'query'), c.featured);

// The logged-in provider's own coverage areas (declared before /:id)
const own = [requireAuth, requireRole('provider')];
router.get('/me/service-areas', ...own, areas.list);
router.post('/me/service-areas', ...own, validate(serviceAreaDto), areas.create);
router.put('/me/service-areas/:id', ...own, validate(idParamDto, 'params'), validate(serviceAreaDto), areas.update);
router.delete('/me/service-areas/:id', ...own, validate(idParamDto, 'params'), areas.remove);

// The logged-in provider's own business listing
router.get('/me', ...own, biz.getOwn);
router.put('/me', ...own, validate(businessProfileDto), biz.updateDetails);
router.put('/me/services', ...own, validate(businessServicesDto), biz.replaceServices);
router.put('/me/hours', ...own, validate(businessHoursDto), biz.replaceHours);
router.put('/me/auto-reply', ...own, validate(autoReplyDto), biz.setAutoReply);
router.put('/me/logo', ...own, validate(logoDto), biz.setLogo);
router.delete('/me/logo', ...own, biz.removeLogo);

// Public listing (owners and administrators may also preview one that is waiting for approval)
router.get('/:id', optionalAuth, validate(idParamDto, 'params'), validate(profileQueryDto, 'query'), c.profile);
// Customers review any listed business: their own review, and writing one
const customer = [requireAuth, requireRole('customer')];
router.get('/:id/reviews/mine', ...customer, validate(idParamDto, 'params'), reviews.mine);
router.post('/:id/reviews', ...customer, validate(idParamDto, 'params'), validate(reviewBodyDto), reviews.create);
router.get('/:id/reviews', optionalAuth, validate(idParamDto, 'params'), validate(reviewsQueryDto, 'query'), c.reviews);
router.get('/:id/logo', optionalAuth, validate(idParamDto, 'params'), biz.logo);
export default router;
