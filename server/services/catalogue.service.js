import * as catalogue from '../repositories/catalogue.repository.js';
import { HttpError } from '../utils/httpError.js';

const mapCategory = (c) => ({
  id: c.id,
  slug: c.slug,
  name: c.name,
  description: c.description,
  icon: c.icon,
  providerListings: c.provider_listings,
  subcategories: c.subcategories.map((s) => ({ ...s, minPrice: s.minPrice === null ? null : Number(s.minPrice) })),
});

export async function listCategories() {
  return (await catalogue.listCategoriesWithSubcategories()).map(mapCategory);
}

export async function getCategory(slug) {
  const category = (await listCategories()).find((c) => c.slug === slug);
  if (!category) throw new HttpError(404, 'This service category does not exist.');
  return category;
}

export async function listPopular() {
  return (await catalogue.listPopularSubcategories(8)).map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    description: s.description,
    categorySlug: s.category_slug,
    categoryName: s.category_name,
    providerCount: s.provider_count,
    minPrice: s.min_price === null ? null : Number(s.min_price),
  }));
}
