import * as requests from '../services/request.service.js';

export async function create(req, res) {
  res.status(201).json({ request: await requests.create(req.user.id, req.valid) });
}

export async function listMine(req, res) {
  res.json({ requests: await requests.listMine(req.user.id) });
}

export async function getOne(req, res) {
  res.json({ request: await requests.get(req.user.id, req.valid.id) });
}
