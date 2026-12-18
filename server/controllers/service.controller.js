import * as catalogue from '../services/catalogue.service.js';

export async function listCategories(_req, res) {
  res.json({ categories: await catalogue.listCategories() });
}

export async function getCategory(req, res) { 
  res.json({ category: await catalogue.getCategory(req.params.slug) });
}

export async function listPopular(_req, res) { //returns the most popular services, based on the number of bookings in the last 30 days
  res.json({ services: await catalogue.listPopular() });
}

export async function listTopRated(_req, res) {
  res.json({ services: await catalogue.listTopRated() });
}
