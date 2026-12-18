const clients = new Map(); 
const HEARTBEAT_MS = 25000;

export function connect(userId, req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');

  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId).add(res);

  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), HEARTBEAT_MS);
  req.on('close', () => {
    clearInterval(heartbeat);
    const set = clients.get(userId);
    set?.delete(res);
    if (set?.size === 0) clients.delete(userId);
  });
}

export function publish(userIds, type, data) {
  const payload = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const id of [].concat(userIds)) {
    for (const res of clients.get(id) ?? []) res.write(payload);
  }
}

export function connectedCount() {
  let n = 0;
  for (const set of clients.values()) n += set.size;
  return n;
}
