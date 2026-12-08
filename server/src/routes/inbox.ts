import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { conversationMessages, conversations } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { clockTime } from '../lib/dates.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { getInbox } from '../lib/state.js';

export const inboxRouter = Router();

inboxRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await getInbox(uid(req)));
  }),
);

async function getOwnConversation(userId: string, conversationId: string) {
  if (!z.string().uuid().safeParse(conversationId).success) {
    throw new HttpError(404, 'Percakapan tidak ditemukan.');
  }
  const [conv] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));
  if (!conv) throw new HttpError(404, 'Percakapan tidak ditemukan.');
  return conv;
}

const sendSchema = z.object({ text: z.string().trim().min(1).max(2000) });

inboxRouter.post(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const { text } = sendSchema.parse(req.body);
    const conv = await getOwnConversation(uid(req), req.params.id);
    const [msg] = await db
      .insert(conversationMessages)
      .values({ conversationId: conv.id, sender: 'user', text, time: clockTime() })
      .returning();
    await db.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, conv.id));
    res.status(201).json({ id: msg.id, sender: msg.sender, text: msg.text, time: msg.time });
  }),
);

inboxRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const conv = await getOwnConversation(uid(req), req.params.id);
    await db.update(conversations).set({ unreadCount: 0 }).where(eq(conversations.id, conv.id));
    res.status(204).end();
  }),
);
