// Response DTOs: a business's own listing (My business).
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
import { DEFAULT_AUTO_REPLY, autoReplyText } from '../utils/autoReply.js';
// A provider's own business listing, as the "My business" page edits it.
const toNumber = (v) => (v === null || v === undefined ? null : Number(v));

export const logoUrl = (id, updatedAt) => (updatedAt ? `/api/providers/${id}/logo?v=${new Date(updatedAt).getTime()}` : null);

export class BusinessDto {
  static fromOwnRow(r) {
    return {
      id: r.user_id,
      ownerName: r.full_name,
      displayName: r.display_name,
      providerType: r.provider_type,
      category: r.category_id ? { id: r.category_id, slug: r.category_slug, name: r.category_name } : null,
      bio: r.bio ?? '',
      yearsExperience: r.years_experience,
      city: r.base_city,
      businessPhone: r.business_phone,
      whatsapp: r.whatsapp,
      contactEmail: r.contact_email,
      website: r.website,
      acceptsRequests: r.accepts_requests,
      logoUrl: logoUrl(r.user_id, r.logo_updated_at),
      status: r.verification_status,
      statusReason: r.status_reason,
      rating: { average: toNumber(r.rating_avg), count: r.rating_count },
      services: (r.services ?? []).map((s) => ({
        subcategoryId: s.subcategory_id,
        slug: s.slug,
        name: s.name,
        pricingType: s.pricing_type,
        basePrice: toNumber(s.base_price),
        currency: s.currency,
        description: s.description,
      })),
      hours: r.hours ?? [],
      serviceAreaCount: r.area_count,
      // The automatic reply to new conversations: on or off, the business's own text (or null),
      // and the text customers actually receive
      autoReply: {
        enabled: r.auto_reply_enabled,
        message: r.auto_reply_message ?? null,
        defaultMessage: DEFAULT_AUTO_REPLY,
        preview: autoReplyText(r.auto_reply_message, r.display_name),
      },
      // What still stops the listing from being useful to customers
      missing: [
        !r.category_id && 'category',
        !(r.services ?? []).length && 'services',
        !r.area_count && 'serviceArea',
        !(r.hours ?? []).length && 'hours',
        !r.bio && 'description',
      ].filter(Boolean),
    };
  }
}
