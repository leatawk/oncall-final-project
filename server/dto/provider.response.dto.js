// Response DTOs: business cards and public profiles.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
// Provider rows as the website shows them. Distances are straight-line
// ("as the crow flies"), never driving distances.
import { logoUrl } from './business.response.dto.js';

const toNumber = (v) => (v === null || v === undefined ? null : Number(v));
const snippet = (text, max = 160) => (!text ? null : text.length <= max ? text : `${text.slice(0, text.lastIndexOf(' ', max - 1) > 80 ? text.lastIndexOf(' ', max - 1) : max - 1)}…`);

function mapService(s) {
  return {
    subcategoryId: s.subcategory_id,
    slug: s.slug,
    name: s.name,
    categorySlug: s.category_slug,
    pricingType: s.pricing_type,
    basePrice: toNumber(s.base_price),
    currency: s.currency,
    description: s.description ?? null,
  };
}

export class ProviderDto {
  static fromSearchRow(row) {
    return {
      id: row.id,
      fullName: row.full_name,
      displayName: row.display_name,
      providerType: row.provider_type,
      isSample: row.is_sample,
      city: row.base_city,
      category: row.category_slug ? { slug: row.category_slug, name: row.category_name } : null,
      summary: snippet(row.bio),
      logoUrl: logoUrl(row.id, row.logo_updated_at),
      yearsExperience: row.years_experience,
      rating: { average: toNumber(row.rating_avg), count: row.rating_count },
      distanceMeters: row.distance_m === null ? null : Math.round(row.distance_m),
      service: row.service ? mapService(row.service) : null,
      services: (row.services ?? []).map(mapService),
      availability: row.availability ?? [],
      availableToday: row.available_today ?? false,
      location: row.lat === null ? null : { lat: Number(row.lat), lng: Number(row.lng) },
    };
  }

  static fromProfileRow(row) {
    return {
      ...ProviderDto.fromSearchRow(row),
      bio: row.bio,
      memberSince: row.created_at,
      status: row.verification_status,
      contact: {
        phone: row.business_phone ?? null,
        whatsapp: row.whatsapp ?? null,
        email: row.contact_email ?? null,
        website: row.website ?? null,
      },
      serviceAreas: (row.service_areas ?? []).map((a) => ({
        label: a.label,
        radiusMeters: a.radius_m,
        center: { lat: Number(a.lat), lng: Number(a.lng) },
      })),
    };
  }
}
