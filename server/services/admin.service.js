// Administrators approve, reject or suspend business listings and moderate reviews.
import { withTransaction } from '../config/database.js';
import * as admin from '../repositories/admin.repository.js';
import * as notifications from '../repositories/notification.repository.js';
import { logoUrl } from '../models/Business.js';
import { HttpError } from '../utils/httpError.js';

const toNumber = (v) => (v === null || v === undefined ? null : Number(v));

export async function providers(filters) {
  const [rows, counts] = await Promise.all([admin.listProviders(filters), admin.counts()]);
  return {
    counts: { pending: 0, verified: 0, rejected: 0, suspended: 0, ...counts },
    providers: rows.map((r) => ({
      id: r.user_id,
      displayName: r.display_name,
      providerType: r.provider_type,
      status: r.verification_status,
      statusReason: r.status_reason,
      ownerName: r.full_name,
      email: r.email,
      phone: r.business_phone,
      city: r.base_city,
      category: r.category_name,
      services: r.services,
      description: r.bio,
      logoUrl: logoUrl(r.user_id, r.logo_updated_at),
      rating: { average: toNumber(r.rating_avg), count: r.rating_count },
      serviceAreaCount: r.area_count,
      hoursSet: r.hour_count > 0,
      createdAt: r.created_at,
      verifiedAt: r.verified_at,
    })),
  };
}

const MESSAGES = {
  verified: ['Your business is approved', 'Customers can now find your business on OnCall.'],
  rejected: ['Your business was not approved', null],
  suspended: ['Your business is suspended', null],
};

export async function setProviderStatus(adminId, providerId, status, reason) {
  const row = await withTransaction(async (client) => {
    const updated = await admin.setProviderStatus(client, providerId, adminId, status, reason);
    if (!updated) throw new HttpError(404, 'Business not found.');
    const [title, body] = MESSAGES[status];
    await notifications.insertMany(client, [{
      userId: providerId, type: status === 'verified' ? 'provider_verified' : 'system', title, body: body ?? reason,
    }]);
    return updated;
  });
  return { id: row.user_id, status: row.verification_status };
}

export async function reviews(filters) {
  const rows = await admin.listReviews(filters);
  return {
    total: rows[0]?.total ?? 0,
    reviews: rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      hidden: r.is_hidden,
      hiddenReason: r.hidden_reason,
      business: { id: r.provider_id, name: r.display_name },
      reviewerName: r.reviewer_name,
      reviewerIsSample: r.reviewer_is_sample,
    })),
  };
}

export async function setReviewHidden(adminId, reviewId, hidden, reason) {
  const row = await admin.setReviewHidden(reviewId, adminId, hidden, reason);
  if (!row) throw new HttpError(404, 'Review not found.');
  return { id: row.id, hidden: row.is_hidden };
}
