// From request to review:
//   provider sends a quotation -> customer accepts it (creates the booking) ->
//   either side marks the job completed -> the customer reviews it once.
// The rating shown on the business is recalculated by the database from the reviews.
import { withTransaction } from '../config/database.js';
import * as bookings from '../repositories/booking.repository.js';
import * as notifications from '../repositories/notification.repository.js';
import * as realtime from './realtime.service.js';
import { ProviderRequestDto } from '../dto/providerRequest.response.dto.js';
import { HttpError } from '../utils/httpError.js';

const BUCKETS = ['new', 'quoted', 'booked', 'done', 'closed'];

// ---------- Provider: requests sent to me ----------

export async function inbox(providerId, bucket) {
  const [rows, counts] = await Promise.all([bookings.listForProvider(providerId, bucket), bookings.countBuckets(providerId)]);
  return {
    counts: Object.fromEntries(BUCKETS.map((b) => [b, counts[b] ?? 0])),
    requests: rows.map(ProviderRequestDto.fromRow),
  };
}

export async function inboxItem(providerId, requestId) {
  const row = await bookings.findForProvider(providerId, requestId);
  if (!row) throw new HttpError(404, 'Request not found.');
  if (row.my_status === 'sent') await bookings.markViewed(providerId, requestId);
  return ProviderRequestDto.fromRow(row, { detail: true });
}

export async function sendQuotation(providerId, requestId, data) {
  const request = await withTransaction(async (client) => {
    const r = await bookings.lockRequestForProvider(client, providerId, requestId);
    if (!r) throw new HttpError(404, 'Request not found.');
    if (!['open', 'quoted'].includes(r.status)) throw new HttpError(409, 'This request is no longer open for quotations.');
    if (r.my_status === 'declined') throw new HttpError(409, 'You declined this request.');
    await bookings.withdrawPendingQuotes(client, providerId, requestId); // a new quotation replaces the old one
    await bookings.insertQuotation(client, providerId, requestId, data);
    await bookings.setRecipientStatus(client, providerId, requestId, 'quoted');
    await bookings.setRequestStatus(client, requestId, 'quoted', ['open']);
    await notifications.insertMany(client, [{
      userId: r.customer_id, type: 'quotation_received', title: 'New quotation', body: r.title,
      entityType: 'service_request', entityId: requestId,
    }]);
    return r;
  });
  realtime.publish([request.customer_id, providerId], 'request', { requestId });
  return inboxItem(providerId, requestId);
}

export async function decline(providerId, requestId) {
  const request = await withTransaction(async (client) => {
    const r = await bookings.lockRequestForProvider(client, providerId, requestId);
    if (!r) throw new HttpError(404, 'Request not found.');
    if (r.status === 'booked') throw new HttpError(409, 'This request is already booked.');
    await bookings.withdrawPendingQuotes(client, providerId, requestId);
    await bookings.setRecipientStatus(client, providerId, requestId, 'declined');
    return r;
  });
  realtime.publish([request.customer_id, providerId], 'request', { requestId });
  return inboxItem(providerId, requestId);
}

// ---------- Customer: accept one quotation ----------

export async function acceptQuotation(customerId, requestId, quotationId) {
  const result = await withTransaction(async (client) => {
    const request = await bookings.lockRequestForCustomer(client, customerId, requestId);
    if (!request) throw new HttpError(404, 'Request not found.');
    if (!['open', 'quoted'].includes(request.status)) throw new HttpError(409, 'This request already has a booking or is closed.');
    const quote = await bookings.lockPendingQuotation(client, requestId, quotationId);
    if (!quote) throw new HttpError(409, 'This quotation is no longer available.');

    const others = await bookings.acceptQuotation(client, requestId, quotationId);
    const bookingId = await bookings.insertBooking(client, request, quote, customerId); // may hit the double-booking guard
    await bookings.insertEvent(client, bookingId, customerId, 'created', null, 'confirmed');
    await bookings.setRequestStatus(client, requestId, 'booked');
    await notifications.insertMany(client, [
      { userId: quote.provider_id, type: 'quotation_accepted', title: 'Your quotation was accepted', entityType: 'booking', entityId: bookingId },
      ...others.map((id) => ({ userId: id, type: 'quotation_rejected', title: 'The customer chose another professional', entityType: 'service_request', entityId: requestId })),
    ]);
    return { bookingId, providerIds: [quote.provider_id, ...others] };
  });
  realtime.publish([customerId, ...result.providerIds], 'request', { requestId });
  return result.bookingId;
}

// ---------- Either side: finish or cancel a booking ----------

export async function complete(userId, bookingId) {
  const b = await withTransaction(async (client) => {
    const booking = await bookings.lockBookingForParticipant(client, bookingId, userId);
    if (!booking) throw new HttpError(404, 'Booking not found.');
    if (!['confirmed', 'in_progress'].includes(booking.status)) {
      throw new HttpError(409, booking.status === 'completed' ? 'This job is already marked as completed.' : 'A cancelled booking cannot be completed.');
    }
    await bookings.completeBooking(client, bookingId);
    await bookings.insertEvent(client, bookingId, userId, 'status_changed', booking.status, 'completed');
    const other = userId === booking.customer_id ? booking.provider_id : booking.customer_id;
    await notifications.insertMany(client, [{
      userId: other, type: 'booking_completed', title: 'Job marked as completed', body: booking.title, entityType: 'booking', entityId: bookingId,
    }]);
    return booking;
  });
  realtime.publish([b.customer_id, b.provider_id], 'request', { requestId: b.request_id });
  return { requestId: b.request_id };
}

export async function cancel(userId, bookingId, reason) {
  const b = await withTransaction(async (client) => {
    const booking = await bookings.lockBookingForParticipant(client, bookingId, userId);
    if (!booking) throw new HttpError(404, 'Booking not found.');
    if (!['confirmed', 'in_progress'].includes(booking.status)) throw new HttpError(409, 'Only an upcoming booking can be cancelled.');
    await bookings.cancelBooking(client, bookingId, userId, reason);
    await bookings.insertEvent(client, bookingId, userId, 'status_changed', booking.status, 'cancelled', reason);
    await bookings.setRequestStatus(client, booking.request_id, 'cancelled');
    const other = userId === booking.customer_id ? booking.provider_id : booking.customer_id;
    await notifications.insertMany(client, [{
      userId: other, type: 'booking_cancelled', title: 'Booking cancelled', body: reason, entityType: 'booking', entityId: bookingId,
    }]);
    return booking;
  });
  realtime.publish([b.customer_id, b.provider_id], 'request', { requestId: b.request_id });
  return { requestId: b.request_id };
}

// ---------- Customer: one review per completed booking ----------

export async function review(customerId, bookingId, { rating, comment }) {
  const b = await withTransaction(async (client) => {
    const booking = await bookings.lockBookingForParticipant(client, bookingId, customerId);
    // Only the customer of this booking: providers (and anyone else) get "not found"
    if (!booking || booking.customer_id !== customerId) throw new HttpError(404, 'Booking not found.');
    if (booking.status !== 'completed') throw new HttpError(409, 'You can review a service once it is marked as completed.');
    try {
      await bookings.insertReview(client, booking, rating, comment);
    } catch (err) {
      if (err.code === '23505') throw new HttpError(409, 'You have already reviewed this business. You can edit your review on its profile.');
      throw err;
    }
    await notifications.insertMany(client, [{
      userId: booking.provider_id, type: 'review_received', title: `New ${rating}-star review`, body: comment.slice(0, 140),
      entityType: 'booking', entityId: bookingId,
    }]);
    return booking;
  });
  realtime.publish([b.customer_id, b.provider_id], 'request', { requestId: b.request_id });
  return { requestId: b.request_id };
}
