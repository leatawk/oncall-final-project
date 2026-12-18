// Administrators approve, reject or suspend business listings and moderate reviews.
import { withTransaction } from '../config/database.js';
import * as admin from '../repositories/admin.repository.js';
import * as notifications from '../repositories/notification.repository.js';
import { AdminBusinessDto, AdminReviewDto } from '../dto/admin.response.dto.js';
import { HttpError } from '../utils/httpError.js';

export async function providers(filters) { //returns a list of providers matching the given filters, along with counts of providers in each status
  const [rows, counts] = await Promise.all([admin.listProviders(filters), admin.counts()]);
  return {
    counts: { pending: 0, verified: 0, rejected: 0, suspended: 0, ...counts },
    providers: rows.map(AdminBusinessDto.fromRow),
  };
}

const MESSAGES = {
  verified: ['Your business is approved', 'Customers can now find your business on OnCall.'],
  rejected: ['Your business was not approved', null],
  suspended: ['Your business is suspended', null],
};

export async function setProviderStatus(adminId, providerId, status, reason) { //sets the status of a provider, and sends a notification to the provider about the status change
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

export async function reviews(filters) { //returns a list of reviews matching the given filters, along with the total count of reviews matching the filters
  const rows = await admin.listReviews(filters);
  return {
    total: rows[0]?.total ?? 0,
    reviews: rows.map(AdminReviewDto.fromRow),
  };
}

export async function setReviewHidden(adminId, reviewId, hidden, reason) { //sets the hidden status of a review, and sends a notification to the review author if the review is hidden
  const row = await admin.setReviewHidden(reviewId, adminId, hidden, reason);
  if (!row) throw new HttpError(404, 'Review not found.');
  return { id: row.id, hidden: row.is_hidden };
}
