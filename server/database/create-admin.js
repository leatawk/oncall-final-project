// Creates an administrator account (administrators can suspend businesses and moderate reviews).
// Usage, from the server folder:
//   npm run admin:create -- admin@example.com "A strong password 123" "Your Name"
import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { pool } from '../config/database.js';

const [email, password, fullName = 'OnCall Administrator'] = process.argv.slice(2);

async function main() {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Give a valid email address as the first argument.');
  if (!password || password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error('Give a password of at least 10 characters with letters and numbers as the second argument.');
  }
  const { rows } = await pool.query('SELECT id, role FROM users WHERE lower(email) = lower($1)', [email]);
  if (rows[0]) throw new Error(`An account with this email already exists (role: ${rows[0].role}). Use another email.`);
  const hash = await bcrypt.hash(password, env.auth.bcryptRounds);
  await pool.query(
    `INSERT INTO users (email, password_hash, role, full_name) VALUES (lower($1), $2, 'admin', $3)`,
    [email, hash, fullName],
  );
  console.log(`[admin] Administrator ${email} created. Log in on the website to manage businesses and reviews.`);
}

main()
  .catch((err) => {
    console.error(`[admin] ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
