import { Router } from 'express';
import * as c from '../controllers/location.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { geocodeLimiter } from '../middleware/rateLimit.middleware.js';
import { searchPlacesValidator, reverseGeocodeValidator, addressValidator, idParamValidator } from '../validators/location.validator.js';

// Public geocoding routes use Photon/OpenStreetMap. Saved addresses remain private.
export const geocodeRouter = Router();
geocodeRouter.get('/search', geocodeLimiter, validate(searchPlacesValidator, 'query'), c.searchPlaces);
geocodeRouter.get('/reverse', geocodeLimiter, validate(reverseGeocodeValidator, 'query'), c.reverseGeocode);

export const addressRouter = Router();
addressRouter.use(requireAuth);
addressRouter.get('/', c.listAddresses);
addressRouter.post('/', validate(addressValidator), c.createAddress);
addressRouter.put('/:id', validate(idParamValidator, 'params'), validate(addressValidator), c.updateAddress);
addressRouter.patch('/:id/default', validate(idParamValidator, 'params'), c.setDefaultAddress);
addressRouter.delete('/:id', validate(idParamValidator, 'params'), c.deleteAddress);
