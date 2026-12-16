// SQL for users and their profiles. Always parameterized ($1, $2 ...).
import { query } from '../config/database.js';
import { UserDto } from '../dto/user.response.dto.js';

const SELECT_USER = `
  SELECT u.*, pp.verification_status, pp.display_name
    FROM users u
    LEFT JOIN provider_profiles pp ON pp.user_id = u.id`;

export async function findByEmail(email) {
  const { rows } = await query(`${SELECT_USER} WHERE lower(u.email) = lower($1)`, [email]);
  return UserDto.fromRow(rows[0]);
}

export async function findById(id) {
  const { rows } = await query(`${SELECT_USER} WHERE u.id = $1`, [id]);
  return UserDto.fromRow(rows[0]);
}

// Runs inside the caller's transaction (client) so user + profile are created together.
export async function createCustomer(client, { email, passwordHash, fullName, phone, customerType, businessName }) {
  const { rows } = await client.query(
    `INSERT INTO users (email, password_hash, role, full_name, phone)
     VALUES ($1, $2, 'customer', $3, $4) RETURNING id`,
    [email, passwordHash, fullName, phone ?? null],
  );
  const id = rows[0].id;
  await client.query(
    `INSERT INTO customer_profiles (user_id, customer_type, business_name) VALUES ($1, $2, $3)`,
    [id, customerType ?? 'individual', businessName ?? null],
  );
  return id;
}

// A professional account = user + business listing (live at once: customers can find it right away;
// administrators can still suspend or reject it later)
// + the services it offers inside its category (price on request until the owner sets prices).
export async function createProvider(client, { email, passwordHash, fullName, phone, providerType, displayName, city,
  categoryId, subcategoryIds, businessPhone }) {
  const { rows } = await client.query(
    `INSERT INTO users (email, password_hash, role, full_name, phone)
     VALUES ($1, $2, 'provider', $3, $4) RETURNING id`,
    [email, passwordHash, fullName, phone ?? null],
  );
  const id = rows[0].id;
  await client.query(
    `INSERT INTO provider_profiles (user_id, provider_type, display_name, base_city, category_id, business_phone,
                                    verification_status, verified_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'verified', now())`,
    [id, providerType, displayName, city ?? null, categoryId, businessPhone],
  );
  for (const subcategoryId of subcategoryIds) {
    await client.query(
      `INSERT INTO provider_services (provider_id, subcategory_id, pricing_type) VALUES ($1, $2, 'quote')`,
      [id, subcategoryId],
    );
  }
  return id;
}

export async function touchLastLogin(id) {
  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
}
