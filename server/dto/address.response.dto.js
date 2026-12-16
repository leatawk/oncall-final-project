// Response DTOs: saved addresses.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
export class AddressDto {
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
