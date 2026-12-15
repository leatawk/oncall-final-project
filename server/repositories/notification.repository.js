export async function insertMany(client, notifications) {
  for (const n of notifications) {
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [n.userId, n.type, n.title, n.body ?? null, n.entityType ?? null, n.entityId ?? null],
    );
  }
}
