import * as reviews from '../services/review.service.js';

export async function mine(req, res) { //returns the review for the given request, if it exists
  res.json(await reviews.mine(req.user, req.valid.id));
}

export async function create(req, res) { //creates a new review for the given request
  const { id, ...body } = req.valid;
  res.status(201).json(await reviews.create(req.user, id, body));
}

export async function update(req, res) { //updates the review for the given request
  const { id, ...body } = req.valid;
  res.json(await reviews.update(req.user, id, body));
}

export async function remove(req, res) {
  res.json(await reviews.remove(req.user, req.valid.id));
}
