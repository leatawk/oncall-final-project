import * as chat from '../services/chat.service.js';

export async function list(req, res) {
  res.json({ conversations: await chat.list(req.user.id) });
}

export async function unreadCount(req, res) {
  res.json({ unread: await chat.unreadCount(req.user.id) });
}

export async function start(req, res) {
  res.status(201).json(await chat.start(req.user, req.valid));
}

export async function get(req, res) {
  res.json(await chat.get(req.user.id, req.valid.id, { before: req.valid.before }));
}

export async function send(req, res) {
  const result = await chat.send(req.user.id, req.valid.id, req.valid.body, req.valid.clientRef);
  res.status(result.duplicate ? 200 : 201).json(result);
}

export async function markRead(req, res) {
  res.json(await chat.markRead(req.user.id, req.valid.id, req.valid.lastMessageId));
}
