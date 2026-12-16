// Response DTOs: the logged-in user.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
// Converts a users row into safe objects. password_hash never leaves this file.
export class UserDto {
  constructor(row) {
    this.id = row.id;
    this.email = row.email;
    this.role = row.role;
    this.fullName = row.full_name;
    this.phone = row.phone ?? null;
    this.isSample = row.is_sample ?? false;
    this.createdAt = row.created_at;
    this.providerStatus = row.verification_status ?? null;
    this.displayName = row.display_name ?? null;
    Object.defineProperty(this, 'passwordHash', { value: row.password_hash, enumerable: false });
  }

  static fromRow(row) {
    return row ? new UserDto(row) : null;
  }

  toPublic() {
    return {
      id: this.id,
      email: this.email,
      role: this.role,
      fullName: this.fullName,
      phone: this.phone,
      createdAt: this.createdAt,
      ...(this.role === 'provider' && {
        provider: { displayName: this.displayName, verificationStatus: this.providerStatus },
      }),
    };
  }
}
