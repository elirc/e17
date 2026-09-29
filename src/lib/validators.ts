import { z } from "zod";

export const registerSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Use letters, numbers, or underscores."),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(60).optional(),
});

export const loginSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(8).max(128),
});

export const createTopicSchema = z.object({
  categoryId: z.string().min(1),
  title: z.string().min(6).max(140),
  content: z.string().min(12).max(20000),
  tagIds: z.array(z.string()).max(5).default([]),
});

export const createPostSchema = z.object({
  topicId: z.string().min(1),
  content: z.string().min(2).max(20000),
  parentPostId: z.string().optional(),
});

export const editPostSchema = z.object({
  postId: z.string().min(1),
  content: z.string().min(2).max(20000),
  reason: z.string().max(200).optional(),
});

export const createCategorySchema = z.object({
  name: z.string().min(3).max(60),
  slug: z.string().min(2).max(60),
  description: z.string().min(12).max(300),
  visibility: z.enum(["PUBLIC", "MEMBERS", "PRIVATE"]),
  color: z.string().min(4).max(20).default("#14532d"),
  minTrustLevelToPost: z.coerce.number().int().min(0).max(3).default(0),
  requireTagCount: z.coerce.number().int().min(0).max(3).default(0),
});

export const createTagSchema = z.object({
  name: z.string().min(2).max(30),
  slug: z.string().min(2).max(30),
  description: z.string().max(160).optional(),
  color: z.string().min(4).max(20).default("#0f766e"),
});

export const flagSchema = z.object({
  postId: z.string().optional(),
  topicId: z.string().optional(),
  reasonCode: z.string().min(2).max(50),
  details: z.string().max(300).optional(),
});

export const moderationActionSchema = z.object({
  targetType: z.enum(["post", "topic", "user", "flag"]),
  targetId: z.string().min(1),
  actionType: z.enum([
    "HIDE_POST",
    "DELETE_POST",
    "RECOVER_POST",
    "SILENCE_USER",
    "SUSPEND_USER",
    "CLOSE_TOPIC",
    "PIN_TOPIC",
    "UNPIN_TOPIC",
    "MOVE_TOPIC",
    "WARN_USER",
  ]),
  reason: z.string().min(3).max(200),
  categoryId: z.string().optional(),
  flagId: z.string().optional(),
});

export const messageThreadSchema = z.object({
  participantIds: z.array(z.string()).min(1).max(8),
  subject: z.string().max(120).optional(),
  body: z.string().min(2).max(5000),
});

export const messageReplySchema = z.object({
  threadId: z.string().min(1),
  body: z.string().min(2).max(5000),
});

export const notificationPreferenceSchema = z.object({
  notifyOnReply: z.boolean(),
  notifyOnMention: z.boolean(),
  notifyOnLike: z.boolean(),
  notifyOnPrivateMessage: z.boolean(),
  notifyOnModeratorAction: z.boolean(),
  emailDigestEnabled: z.boolean(),
});
