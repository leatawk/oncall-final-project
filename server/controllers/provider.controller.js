import * as providers from '../services/provider.service.js';

export async function search(req, res) {
  res.json(await providers.search(req.valid));
}

export async function featured(req, res) {
  res.json({ providers: await providers.featured(req.valid?.sort) });
}

export async function profile(req, res) {
  const point = req.valid.lat !== undefined ? { lat: req.valid.lat, lng: req.valid.lng } : null;
  res.json({ provider: await providers.profile(req.valid.id, point, req.user) });
}

export async function reviews(req, res) {
  res.json(await providers.reviews(req.valid.id, req.valid.page ?? 1, req.user));
}
