import { Router } from 'express';
import * as c from '../controllers/location.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { geocodeLimiter } from '../middleware/rateLimit.middleware.js';
import { searchPlacesDto, reverseGeocodeDto, addressDto, idParamDto } from '../dto/location.request.dto.js';

// Public geocoding routes use Photon/OpenStreetMap. Saved addresses remain private.
export const geocodeRouter = Router();
geocodeRouter.get('/search', geocodeLimiter, validate(searchPlacesDto, 'query'), c.searchPlaces);
geocodeRouter.get('/reverse', geocodeLimiter, validate(reverseGeocodeDto, 'query'), c.reverseGeocode);

export const addressRouter = Router();
addressRouter.use(requireAuth);
addressRouter.get('/', c.listAddresses);
addressRouter.post('/', validate(addressDto), c.createAddress);
addressRouter.put('/:id', validate(idParamDto, 'params'), validate(addressDto), c.updateAddress);
addressRouter.patch('/:id/default', validate(idParamDto, 'params'), c.setDefaultAddress);
addressRouter.delete('/:id', validate(idParamDto, 'params'), c.deleteAddress);
