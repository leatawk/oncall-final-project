// Request DTOs: business search, profile and review list queries.
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
import { createChecker, SLUG_PATTERN } from '../utils/validate.js';

export function searchQueryDto(input) {
  const c = createChecker(input);
  c.string('service', { max: 60, pattern: SLUG_PATTERN });
  c.string('category', { max: 60, pattern: SLUG_PATTERN, as: 'categorySlug' });
  c.string('q', { max: 80 });
  c.coordinates('lat', 'lng', { required: false });
  c.number('radius', { min: 1, max: 100, as: 'radiusKm' });
  c.number('maxPrice', { min: 0, max: 100000 });
  c.boolean('includeQuote');
  c.number('minRating', { min: 1, max: 5 });
  c.string('availableOn', { pattern: /^\d{4}-\d{2}-\d{2}$/, message: 'Use the format YYYY-MM-DD.' });
  c.oneOf('providerType', ['individual', 'business']);
  c.oneOf('sort', ['distance', 'rating', 'price']);
  c.number('page', { min: 1, max: 500, integer: true });

  const v = c.value;
  v.radiusM = Math.round((v.radiusKm ?? 10) * 1000);
  v.includeQuote = v.includeQuote ?? true;
  v.limit = 20;
  v.offset = ((v.page ?? 1) - 1) * v.limit;
  return c;
}

export function profileQueryDto(input) {
  const c = createChecker(input);
  c.coordinates('lat', 'lng', { required: false });
  return c;
}

export function reviewsQueryDto(input) {
  const c = createChecker(input);
  c.number('page', { min: 1, max: 1000, integer: true });
  return c;
}

export function featuredQueryDto(input) {
  const c = createChecker(input);
  c.oneOf('sort', ['rated', 'popular']);
  return c;
}
