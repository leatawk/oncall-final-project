// Mounts every feature router under /api.
import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import serviceRoutes from './service.routes.js';
import providerRoutes from './provider.routes.js';
import requestRoutes from './request.routes.js';
import { geocodeRouter, addressRouter } from './location.routes.js';
import providerRequestRoutes from './providerRequest.routes.js';
import bookingRoutes from './booking.routes.js';
import conversationRoutes from './conversation.routes.js';
import adminRoutes from './admin.routes.js';
import reviewRoutes from './review.routes.js';
import eventRoutes from './event.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/catalogue', serviceRoutes);
router.use('/providers', providerRoutes);
router.use('/geocode', geocodeRouter);
router.use('/addresses', addressRouter);
router.use('/requests', requestRoutes);
router.use('/provider/requests', providerRequestRoutes);
router.use('/bookings', bookingRoutes);
router.use('/conversations', conversationRoutes);
router.use('/reviews', reviewRoutes);
router.use('/admin', adminRoutes);
router.use('/events', eventRoutes);

export default router;
