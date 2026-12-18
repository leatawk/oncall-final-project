import * as chat from '../services/chat.service.js';

export async function list(req, res) { //returns all conversations for the user
  res.json({ conversations: await chat.list(req.user.id) });
}

export async function unreadCount(req, res) { //returns the number of unread messages for the user
  res.json({ unread: await chat.unreadCount(req.user.id) });
}

export async function start(req, res) { //starts a new conversation with the given user, or returns the existing one if it already exists
  res.status(201).json(await chat.start(req.user, req.valid));
}

export async function get(req, res) { //returns all messages in a conversation, optionally filtered by a timestamp
  res.json(await chat.get(req.user.id, req.valid.id, { before: req.valid.before }));
}

export async function send(req, res) {
  const result = await chat.send(req.user.id, req.valid.id, req.valid.body, req.valid.clientRef);
  res.status(result.duplicate ? 200 : 201).json(result);
}

export async function markRead(req, res) {
  res.json(await chat.markRead(req.user.id, req.valid.id, req.valid.lastMessageId));
}
