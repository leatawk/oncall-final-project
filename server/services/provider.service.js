import * as providers from '../repositories/provider.repository.js';
import * as catalogue from '../repositories/catalogue.repository.js';
import { Provider } from '../models/Provider.js';
import { HttpError } from '../utils/httpError.js';
import { env } from '../config/env.js';

// Set for every sample account by database/samples/010_sample_logins.sql (development only)
const SAMPLE_PASSWORD = 'SamplePass123';

export async function search(filters) {
  let service = null;
  if (filters.service) {
    service = await catalogue.findSubcategoryBySlug(filters.service);
    if (!service) throw new HttpError(404, 'This service does not exist.');
  }
  const { rows, total } = await providers.searchProviders({ ...filters, subcategoryId: service?.id });
  return {
    service: service && {
      id: service.id,
      slug: service.slug,
      name: service.name,
      description: service.description,
      categorySlug: service.category_slug,
      categoryName: service.category_name,
    },
    total,
    providers: rows.map(Provider.fromSearchRow),
  };
}

export async function featured() {
  return (await providers.listFeatured(6)).map(Provider.fromSearchRow);
}

const mapReview = (r) => ({
  id: r.id,
  rating: r.rating,
  comment: r.comment,
  providerReply: r.provider_reply,
  createdAt: r.created_at,
  reviewerName: r.reviewer_first_name,
  reviewerIsSample: r.reviewer_is_sample,
  serviceName: r.service_name,
});

function mapSummary(s) {
  return {
    average: s.average === null ? null : Number(s.average),
    count: s.count,
    distribution: { 5: s.r5, 4: s.r4, 3: s.r3, 2: s.r2, 1: s.r1 },
  };
}

export async function profile(id, point, viewer) {
  const row = await providers.findPublicProfile(id, point, viewer);
  if (!row) throw new HttpError(404, 'This professional does not exist or is not verified yet.');
  const [reviews, summary] = await Promise.all([providers.listReviews(id, 10), providers.reviewSummary(id)]);
  return {
    ...Provider.fromProfileRow(row),
    reviews: reviews.map(mapReview),
    reviewSummary: mapSummary(summary),
    // Development only: how to log in as a sample business to answer its messages
    sampleLogin: row.is_sample && !env.isProduction ? { email: row.email, password: SAMPLE_PASSWORD } : null,
  };
}

export const REVIEWS_PER_PAGE = 10;

export async function reviews(id, page, viewer) {
  if (!(await providers.findPublicProfile(id, null, viewer))) throw new HttpError(404, 'This professional does not exist or is not verified yet.');
  const [rows, summary] = await Promise.all([
    providers.listReviews(id, REVIEWS_PER_PAGE, (page - 1) * REVIEWS_PER_PAGE),
    providers.reviewSummary(id),
  ]);
  return {
    summary: mapSummary(summary),
    reviews: rows.map(mapReview),
    page,
    totalPages: Math.max(1, Math.ceil(summary.count / REVIEWS_PER_PAGE)),
  };
}
