// Response DTOs: administration (businesses to approve, reviews to moderate).
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
import { logoUrl } from './business.response.dto.js';

const toNumber = (v) => (v === null || v === undefined ? null : Number(v));

export class AdminBusinessDto {
  static fromRow(r) {
    return {
      id: r.user_id,
      displayName: r.display_name,
      providerType: r.provider_type,
      status: r.verification_status,
      statusReason: r.status_reason,
      ownerName: r.full_name,
      email: r.email,
      phone: r.business_phone,
      city: r.base_city,
      category: r.category_name,
      services: r.services,
      description: r.bio,
      logoUrl: logoUrl(r.user_id, r.logo_updated_at),
      rating: { average: toNumber(r.rating_avg), count: r.rating_count },
      serviceAreaCount: r.area_count,
      hoursSet: r.hour_count > 0,
      createdAt: r.created_at,
      verifiedAt: r.verified_at,
    };
  }
}

export class AdminReviewDto {
  static fromRow(r) {
    return {
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      hidden: r.is_hidden,
      hiddenReason: r.hidden_reason,
      business: { id: r.provider_id, name: r.display_name },
      reviewerName: r.reviewer_full_name,
      reviewerIsSample: r.reviewer_is_sample,
      serviceName: r.service_name,
      verified: r.verified,
      edited: Boolean(r.updated_at),
    };
  }
}
