import { Router } from 'express';
import * as c from '../controllers/service.controller.js';

const router = Router();
router.get('/categories', c.listCategories);
router.get('/categories/:slug', c.getCategory);
router.get('/popular', c.listPopular);
export default router;
