import * as areas from '../services/serviceArea.service.js';

export async function list(req, res) { //returns all service areas for the given user
  res.json(await areas.list(req.user.id));
}

export async function create(req, res) { //creates a new service area for the given user
  res.status(201).json({ area: await areas.create(req.user.id, req.valid) });
}

export async function update(req, res) { //updates an existing service area for the given user
  res.json({ area: await areas.update(req.user.id, req.valid.id, req.valid) });
}

export async function remove(req, res) { //removes an existing service area for the given user
  await areas.remove(req.user.id, req.valid.id);
  res.status(204).end();
}
