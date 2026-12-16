import * as business from '../services/business.service.js';

export async function getOwn(req, res) {
  res.json({ business: await business.getOwn(req.user.id) });
}

export async function updateDetails(req, res) {
  res.json(await business.updateDetails(req.user.id, req.valid));
}

export async function replaceServices(req, res) {
  res.json({ business: await business.replaceServices(req.user.id, req.valid.services) });
}

export async function replaceHours(req, res) {
  res.json({ business: await business.replaceHours(req.user.id, req.valid.hours) });
}

export async function setAutoReply(req, res) {
  res.json({ business: await business.setAutoReply(req.user.id, req.valid) });
}

export async function setLogo(req, res) {
  res.json({ business: await business.setLogo(req.user.id, req.valid.logo) });
}

export async function removeLogo(req, res) {
  res.json({ business: await business.setLogo(req.user.id, null) });
}

// The image itself. Its URL changes whenever the logo changes (?v=...), so it can be cached.
export async function logo(req, res) {
  const row = await business.getLogo(req.valid.id, req.user);
  res.set('Content-Type', row.logo_mime);
  res.set('Cache-Control', row.verification_status === 'verified' ? 'public, max-age=86400' : 'private, no-store');
  res.send(row.logo);
}
