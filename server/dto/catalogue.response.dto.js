// Response DTOs: categories and services (the catalogue, popular and highly rated services).
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
const toNumber = (v) => (v === null || v === undefined ? null : Number(v));

export class CategoryDto {
  static fromRow(c) {
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      icon: c.icon,
      providerListings: c.provider_listings,
      subcategories: c.subcategories.map((s) => ({ ...s, minPrice: toNumber(s.minPrice) })),
    };
  }
}

export class ServiceDto {
  // A service with how many professionals offer it and the lowest price
  static fromPopularRow(s) {
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      description: s.description,
      categorySlug: s.category_slug,
      categoryName: s.category_name,
      providerCount: s.provider_count,
      minPrice: toNumber(s.min_price),
    };
  }

  // A service with the average of its reviews
  static fromTopRatedRow(s) {
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      description: s.description,
      categorySlug: s.category_slug,
      categoryName: s.category_name,
      rating: { average: Number(s.average), count: s.review_count },
      businessCount: s.business_count,
    };
  }
}
