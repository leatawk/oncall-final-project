// Development helper: moves some of a customer's waiting requests forward, so My requests shows
// every stage. It goes through the same steps as the website, using the same services:
//   the business the request was sent to sends a quotation -> the customer accepts it (booked)
//   -> for the oldest ones, the business marks the job completed.
// Quotations say they were created by this script. Requests sent to nobody stay waiting.
//
// Usage, from the server folder:
//   npm run db:demo-bookings -- customer@example.com            (about a third completed, a third booked)
//   npm run db:demo-bookings -- customer@example.com 2 3        (2 completed, 3 booked)
//   npm run db:demo-bookings                                    (lists customers with waiting requests)
import { env } from '../config/env.js';
import { pool } from '../config/database.js';
import * as bookingService from '../services/booking.service.js';

const [email, completedArg, bookedArg] = process.argv.slice(2);
const DAY = 24 * 3600 * 1000;
const MESSAGE = 'Demo quotation, created with npm run db:demo-bookings.';

// 10:00 Beirut time, `offset` days from today
function tenAm(offset) {
  const d = new Date(Date.now() + offset * DAY);
  const day = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Beirut' }); // YYYY-MM-DD
  return new Date(`${day}T10:00:00+02:00`);
}

// First day (going in `step` direction from `from`) when the business has no booking at that time
async function freeSlot(providerId, from, step) {
  for (let i = 0, offset = from; i < 60; i += 1, offset += step) {
    const start = tenAm(offset);
    const end = new Date(start.getTime() + 2 * 3600 * 1000);
    const { rows } = await pool.query(
      `SELECT 1 FROM bookings WHERE provider_id = $1 AND status <> 'cancelled'
          AND tstzrange(scheduled_start, scheduled_end) && tstzrange($2, $3) LIMIT 1`,
      [providerId, start, end],
    );
    if (!rows.length) return { start, end, next: offset + step };
  }
  throw new Error(`No free time found for business ${providerId}.`);
}

async function listCustomers() {
  const { rows } = await pool.query(
    `SELECT u.email, count(*)::int AS waiting
       FROM service_requests r JOIN users u ON u.id = r.customer_id
      WHERE r.status IN ('open', 'quoted') AND NOT u.is_sample
      GROUP BY u.email ORDER BY waiting DESC, u.email LIMIT 20`,
  );
  console.log('[demo] Give the email of the customer account, for example:');
  console.log('       npm run db:demo-bookings -- someone@example.com');
  if (!rows.length) console.log('[demo] No customer has waiting requests.');
  for (const r of rows) console.log(`       ${r.email}  (${r.waiting} waiting)`);
}

async function main() {
  if (env.isProduction) throw new Error('This helper only runs in development.');
  if (!email) return listCustomers();

  const { rows: users } = await pool.query(`SELECT id, role FROM users WHERE lower(email) = lower($1)`, [email]);
  if (!users[0]) throw new Error(`No account with the email ${email}.`);
  if (users[0].role !== 'customer') throw new Error(`${email} is a ${users[0].role} account; give a customer account.`);
  const customerId = users[0].id;

  // Waiting requests that were sent to at least one live business that has not declined, oldest first
  const { rows: requests } = await pool.query(
    `SELECT r.id, r.title, rr.provider_id, pp.display_name
       FROM service_requests r
       JOIN LATERAL (
         SELECT rr.provider_id FROM request_recipients rr
           JOIN provider_profiles p ON p.user_id = rr.provider_id AND p.verification_status = 'verified'
           JOIN users pu ON pu.id = rr.provider_id AND pu.is_active
          WHERE rr.request_id = r.id AND rr.status <> 'declined'
          ORDER BY rr.provider_id LIMIT 1) rr ON TRUE
       JOIN provider_profiles pp ON pp.user_id = rr.provider_id
      WHERE r.customer_id = $1 AND r.status IN ('open', 'quoted')
      ORDER BY r.created_at, r.id`,
    [customerId],
  );
  if (!requests.length) {
    console.log('[demo] No waiting request of this customer was sent to a business, so there is nothing to book.');
    return;
  }

  const third = Math.max(1, Math.floor(requests.length / 3));
  const completedCount = Math.min(requests.length, completedArg !== undefined ? Number(completedArg) : third);
  const bookedCount = Math.min(requests.length - completedCount, bookedArg !== undefined ? Number(bookedArg) : third);
  if (!Number.isInteger(completedCount) || !Number.isInteger(bookedCount) || completedCount < 0 || bookedCount < 0) {
    throw new Error('The counts must be whole numbers, for example: 2 3');
  }

  let past = -2; // completed jobs: 10:00 on earlier days
  let future = 2; // booked jobs: 10:00 on coming days
  for (const [i, r] of requests.slice(0, completedCount + bookedCount).entries()) {
    const done = i < completedCount;
    const slot = await freeSlot(r.provider_id, done ? past : future, done ? -1 : 1);
    if (done) past = slot.next; else future = slot.next;
    const price = 25 + (Number(r.id) % 8) * 10;

    await bookingService.sendQuotation(r.provider_id, r.id, { price, start: slot.start, end: slot.end, message: MESSAGE });
    const { rows: q } = await pool.query(
      `SELECT id FROM quotations WHERE request_id = $1 AND provider_id = $2 AND status = 'pending' ORDER BY id DESC LIMIT 1`,
      [r.id, r.provider_id],
    );
    const bookingId = await bookingService.acceptQuotation(customerId, r.id, q[0].id);
    if (done) await bookingService.complete(r.provider_id, bookingId);
    console.log(`[demo] Request ${r.id} "${r.title}": ${done ? 'completed' : 'booked'} with ${r.display_name}, $${price}`);
  }
  const left = requests.length - completedCount - bookedCount;
  console.log(`[demo] Done: ${completedCount} completed, ${bookedCount} booked, ${left} still waiting. Reload My requests.`);
}

main()
  .catch((err) => {
    console.error(`[demo] ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
