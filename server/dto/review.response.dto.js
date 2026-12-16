// Response DTOs: reviews and rating summaries.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
// Reviews as the API returns them. "verified" means the reviewer completed a booking with the
// business through OnCall; reviews written without one are shown without that label.
const shortName = (full) => {
  const [first, ...rest] = (full ?? '').trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
};

export class ReviewDto {
  static fromRow(r, viewerId = null) {
    return {
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      providerReply: r.provider_reply,
      createdAt: r.created_at,
      updatedAt: r.updated_at ?? null,
      reviewerName: shortName(r.reviewer_full_name),
      reviewerIsSample: r.reviewer_is_sample,
      serviceId: r.subcategory_id ?? null,
      serviceName: r.service_name ?? null,
      verified: Boolean(r.verified),
      hidden: Boolean(r.is_hidden),
      mine: viewerId !== null && r.reviewer_id === viewerId,
    };
  }

  // Average, number of reviews and how many gave each number of stars
  static summary(s) {
    return {
      average: s.average === null ? null : Number(s.average),
      count: s.count,
      distribution: { 5: s.r5, 4: s.r4, 3: s.r3, 2: s.r2, 1: s.r1 },
    };
  }
}
