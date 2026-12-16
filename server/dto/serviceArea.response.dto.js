// Response DTOs: a business's service areas and its base location.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
export class ServiceAreaDto {
  static fromRow(r) {
    return {
      id: r.id,
      label: r.label,
      lat: Number(r.lat),
      lng: Number(r.lng),
      radiusKm: r.radius_m / 1000,
      formattedAddress: r.formatted_address ?? null,
      placeId: r.place_id ?? null,
      updatedAt: r.updated_at,
    };
  }

  static base(b) {
    return b && b.lat !== null ? { lat: Number(b.lat), lng: Number(b.lng), city: b.base_city } : null;
  }
}
