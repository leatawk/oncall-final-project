import * as geocoding from '../services/geocoding.service.js';
import * as addresses from '../services/address.service.js';

export async function searchPlaces(req, res) {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(await geocoding.searchPlaces(req.valid.q));
}

export async function reverseGeocode(req, res) { //returns the address for the given coordinates
  res.set('Cache-Control', 'public, max-age=300');
  res.json(await geocoding.reverseGeocode(req.valid.lat, req.valid.lng));
}

export async function listAddresses(req, res) {
  res.json({ addresses: await addresses.list(req.user.id) });
}

export async function createAddress(req, res) {
  res.status(201).json({ address: await addresses.create(req.user.id, req.valid) });
}

export async function updateAddress(req, res) {
  res.json({ address: await addresses.update(req.user.id, req.valid.id, req.valid) });
}

export async function setDefaultAddress(req, res) {
  res.json({ address: await addresses.makeDefault(req.user.id, req.valid.id) });
}

export async function deleteAddress(req, res) {
  await addresses.remove(req.user.id, req.valid.id);
  res.status(204).end();
}
