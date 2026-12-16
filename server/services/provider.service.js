import * as providers from '../repositories/provider.repository.js';
import * as catalogue from '../repositories/catalogue.repository.js';
import { ProviderDto } from '../dto/provider.response.dto.js';
import { ReviewDto } from '../dto/review.response.dto.js';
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
    providers: rows.map(ProviderDto.fromSearchRow),
  };
}

// sort: 'rated' (best rated, weighted by the number of reviews) or 'popular' (most reviewed)
export async function featured(sort = 'rated') {
  return (await providers.listFeatured(6, sort)).map(ProviderDto.fromSearchRow);
}


export async function profile(id, point, viewer) {
  const row = await providers.findPublicProfile(id, point, viewer);
  if (!row) throw new HttpError(404, 'This professional does not exist or is not verified yet.');
  const [reviews, summary] = await Promise.all([providers.listReviews(id, 10), providers.reviewSummary(id)]);
  return {
    ...ProviderDto.fromProfileRow(row),
    reviews: reviews.map((r) => ReviewDto.fromRow(r, viewer?.id ?? null)),
    reviewSummary: ReviewDto.summary(summary),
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
    summary: ReviewDto.summary(summary),
    reviews: rows.map((r) => ReviewDto.fromRow(r, viewer?.id ?? null)),
    page,
    totalPages: Math.max(1, Math.ceil(summary.count / REVIEWS_PER_PAGE)),
  };
}
