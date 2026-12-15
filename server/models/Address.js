export class Address {
  static fromRow(r) {
    return {
      id: r.id,
      label: r.label,
      city: r.city,
      area: r.area,
      street: r.street,
      building: r.building,
      floor: r.floor,
      apartment: r.apartment,
      directions: r.directions,
      formattedAddress: r.formatted_address ?? null,
      placeId: r.place_id ?? null,
      lat: Number(r.lat),
      lng: Number(r.lng),
      source: r.location_source,
      isDefault: r.is_default,
      createdAt: r.created_at,
    };
  }
}
