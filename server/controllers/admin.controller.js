import * as admin from '../services/admin.service.js';

export async function providers(req, res) {
  res.json(await admin.providers(req.valid));
}

export async function setProviderStatus(req, res) {
  res.json(await admin.setProviderStatus(req.user.id, req.valid.id, req.valid.status, req.valid.reason));
}

export async function reviews(req, res) {
  res.json(await admin.reviews(req.valid));
}

export async function setReviewHidden(req, res) {
  res.json(await admin.setReviewHidden(req.user.id, req.valid.id, req.valid.hidden, req.valid.reason));
}
