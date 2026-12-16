// Response DTOs: a customer's request with quotations and booking.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
import { logoUrl } from './business.response.dto.js';

const num = (v) => (v === null || v === undefined ? null : Number(v));

export class ServiceRequestDto {
  static fromRow(r) {
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      status: r.status,
      service: { id: r.subcategory_id, slug: r.subcategory_slug, name: r.subcategory_name, categoryName: r.category_name },
      location: {
        lat: Number(r.lat),
        lng: Number(r.lng),
        label: r.location_label,
        address: r.location_address ?? null,
        placeId: r.location_place_id ?? null,
      },
      preferredStart: r.preferred_start,
      preferredEnd: r.preferred_end,
      isFlexible: r.is_flexible,
      budgetMax: r.budget_max === null ? null : Number(r.budget_max),
      currency: r.currency,
      createdAt: r.created_at,
      recipients: (r.recipients ?? []).map((x) => ({
        providerId: x.provider_id,
        displayName: x.display_name,
        isSample: x.is_sample,
        status: x.status,
        distanceMeters: x.distance_m,
        logoUrl: logoUrl(x.provider_id, x.logo_updated_at),
        conversationId: x.conversation_id ?? null,
      })),
      quotations: (r.quotations ?? []).map((q) => ({
        id: q.id,
        providerId: q.provider_id,
        displayName: q.display_name,
        logoUrl: logoUrl(q.provider_id, q.logo_updated_at),
        rating: { average: num(q.rating_avg), count: q.rating_count },
        price: num(q.price),
        currency: q.currency,
        start: q.start,
        end: q.end,
        message: q.message,
        status: q.expired && q.status === 'pending' ? 'expired' : q.status,
        createdAt: q.created_at,
      })),
      booking: r.booking
        ? {
            id: r.booking.id,
            providerId: r.booking.provider_id,
            displayName: r.booking.display_name,
            status: r.booking.status,
            start: r.booking.start,
            end: r.booking.end,
            price: num(r.booking.price),
            currency: r.booking.currency,
            completedAt: r.booking.completed_at,
            cancelledAt: r.booking.cancelled_at,
            cancellationReason: r.booking.cancellation_reason,
            review: r.booking.review
              ? { id: r.booking.review.id, rating: r.booking.review.rating, comment: r.booking.review.comment,
                  createdAt: r.booking.review.created_at, updatedAt: r.booking.review.updated_at ?? null,
                  hidden: r.booking.review.hidden }
              : null,
          }
        : null,
    };
  }
}
