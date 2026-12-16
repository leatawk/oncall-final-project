// Response DTOs: a request as the business sees it.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
// A service request as the professional it was sent to sees it.
// Before a booking: the customer's first name and the area only. After the customer
// books this professional: full name and the exact address.
const toNumber = (v) => (v === null || v === undefined ? null : Number(v));

export class ProviderRequestDto {
  static fromRow(r, { detail = false } = {}) {
    const booked = r.booking_id && r.booking_is_mine;
    return {
      id: r.id,
      title: r.title,
      ...(detail && { description: r.description }),
      bucket: r.bucket,
      requestStatus: r.request_status,
      myStatus: r.my_status,
      createdAt: r.created_at,
      sentAt: r.sent_at,
      service: { slug: r.service_slug, name: r.service_name },
      customer: {
        id: r.customer_id,
        name: booked ? r.customer_full_name : r.customer_full_name.split(' ')[0],
        isSample: r.customer_is_sample,
      },
      location: {
        label: r.location_label,
        address: booked ? r.location_address ?? null : null,
        lat: Number(r.lat),
        lng: Number(r.lng),
        distanceMeters: r.distance_m,
      },
      preferredStart: r.preferred_start,
      preferredEnd: r.preferred_end,
      isFlexible: r.is_flexible,
      budgetMax: toNumber(r.budget_max),
      currency: r.currency,
      quotation: r.quote_id
        ? {
            id: r.quote_id,
            price: toNumber(r.quote_price),
            currency: r.quote_currency,
            start: r.quote_start,
            end: r.quote_end,
            message: r.quote_message,
            status: r.quote_status,
          }
        : null,
      booking: booked
        ? {
            id: r.booking_id,
            status: r.booking_status,
            start: r.scheduled_start,
            end: r.scheduled_end,
            price: toNumber(r.agreed_price),
            completedAt: r.completed_at,
            cancellationReason: r.cancellation_reason,
            reviewRating: r.review_rating ?? null,
          }
        : null,
      bookedByOther: Boolean(r.booking_id && !r.booking_is_mine),
      conversationId: r.conversation_id ?? null,
    };
  }
}
