import * as bookings from '../services/booking.service.js';
import * as requests from '../services/request.service.js';

// Provider: requests sent to me
export async function inbox(req, res) {
  res.json(await bookings.inbox(req.user.id, req.valid.bucket));
}

export async function inboxItem(req, res) {
  res.json({ request: await bookings.inboxItem(req.user.id, req.valid.id) });
}

export async function sendQuotation(req, res) {
  res.status(201).json({ request: await bookings.sendQuotation(req.user.id, req.valid.id, req.valid) });
}

export async function decline(req, res) {
  res.json({ request: await bookings.decline(req.user.id, req.valid.id) });
}

// Customer: accept a quotation -> booking
export async function acceptQuotation(req, res) {
  await bookings.acceptQuotation(req.user.id, req.valid.id, req.valid.quotationId);
  res.json({ request: await requests.get(req.user.id, req.valid.id) });
}

// Either side of a booking
export async function complete(req, res) {
  res.json(await bookings.complete(req.user.id, req.valid.id));
}

export async function cancel(req, res) {
  res.json(await bookings.cancel(req.user.id, req.valid.id, req.valid.reason));
}

// Customer: review a completed booking
export async function review(req, res) {
  const { requestId } = await bookings.review(req.user.id, req.valid.id, req.valid);
  res.status(201).json({ request: await requests.get(req.user.id, requestId) });
}
