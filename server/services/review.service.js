import * as reviews from '../repositories/review.repository.js';
import * as providers from '../repositories/provider.repository.js';
import * as notifications from '../repositories/notification.repository.js';
import { withTransaction } from '../config/database.js';
import { ReviewDto } from '../dto/review.response.dto.js';
import { HttpError } from '../utils/httpError.js';

const DUPLICATE = 'You have already reviewed this business. You can edit your review instead.';

async function checkService(providerId, subcategoryId) { // checks that the given business offers the given service, if a service is specified
  if (subcategoryId && !(await reviews.businessOffersService(providerId, subcategoryId))) {
    throw new HttpError(400, 'Choose one of the services this business offers.', {
      fields: { subcategoryId: 'This business does not offer that service.' },
    });
  }
}

async function result(userId, providerId) { // returns the review written by the given user for the given business, and the summary of all reviews for that business
  const [mine, summary] = await Promise.all([reviews.findMine(userId, providerId), providers.reviewSummary(providerId)]);
  return { review: mine ? ReviewDto.fromRow(mine, userId) : null, summary: ReviewDto.summary(summary) };
}

export async function mine(user, providerId) { // returns the review written by the given user for the given business, or null if none
  const row = await reviews.findMine(user.id, providerId);
  return { review: row ? ReviewDto.fromRow(row, user.id) : null };
}

export async function create(user, providerId, data) { // creates a new review for the given business by the given user, and sends a notification to the business
  if (!(await reviews.findReviewableBusiness(providerId))) throw new HttpError(404, 'This business is not available for reviews.');
  await checkService(providerId, data.subcategoryId);
  if (await reviews.findMine(user.id, providerId)) throw new HttpError(409, DUPLICATE);
  try {
    await withTransaction(async (client) => {
      const id = await reviews.insert(client, { reviewerId: user.id, providerId, ...data });
      await notifications.insertMany(client, [{
        userId: providerId, type: 'review_received', title: `New ${data.rating}-star review`,
        body: data.comment.slice(0, 140), entityType: 'review', entityId: id,
      }]);
    });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, DUPLICATE); 
    throw err;
  }
  return result(user.id, providerId);
}

export async function update(user, reviewId, data) { // updates an existing review written by the given user, and checks that the business still offers the service if a service is specified
  const existing = await reviews.findById(reviewId);
  if (!existing || existing.reviewer_id !== user.id || existing.reviewer_is_sample) throw new HttpError(404, 'Review not found.');
  await checkService(existing.provider_id, data.subcategoryId);
  await reviews.update(reviewId, user.id, data);
  return result(user.id, existing.provider_id);
}

export async function remove(user, reviewId) { // removes an existing review written by the given user
  const row = await reviews.remove(reviewId, user.id);
  if (!row) throw new HttpError(404, 'Review not found.');
  return result(user.id, row.provider_id);
}
