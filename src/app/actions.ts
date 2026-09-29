"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  loginUser,
  logoutUser,
  registerUser,
  requestPasswordReset,
  requireStaffUser,
  requireUser,
  resetPassword,
} from "@/lib/auth";
import { createCategory, createTag, getAdminDashboard } from "@/lib/admin";
import {
  createReply,
  createTopic,
  deletePost,
  flagContent,
  markNotification,
  recoverPost,
  toggleBookmark,
  toggleReaction,
  updateNotificationPreferences,
} from "@/lib/forum-core";
import { createPrivateThread, sendMessage } from "@/lib/messages";
import { performModerationAction } from "@/lib/moderation";
import { prisma } from "@/lib/db";

function getString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

function getStringArray(formData: FormData, key: string) {
  return formData.getAll(key).map(String).filter(Boolean);
}

function getBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

export async function registerAction(formData: FormData) {
  const result = await registerUser({
    username: getString(formData, "username"),
    email: getString(formData, "email"),
    password: getString(formData, "password"),
    displayName: getString(formData, "displayName") || undefined,
  });

  redirect(`/verify-email?token=${result.verificationToken.token}&welcome=1`);
}

export async function loginAction(formData: FormData) {
  await loginUser({
    identifier: getString(formData, "identifier"),
    password: getString(formData, "password"),
  });

  redirect("/");
}

export async function logoutAction() {
  await logoutUser();
  redirect("/");
}

export async function forgotPasswordAction(formData: FormData) {
  const token = await requestPasswordReset(getString(formData, "email"));
  redirect(token ? `/reset-password?token=${token.token}&requested=1` : "/forgot-password?sent=1");
}

export async function resetPasswordAction(formData: FormData) {
  await resetPassword(getString(formData, "token"), getString(formData, "password"));
  redirect("/login?reset=1");
}

export async function createTopicAction(formData: FormData) {
  const user = await requireUser();
  const topic = await createTopic(user, {
    categoryId: getString(formData, "categoryId"),
    title: getString(formData, "title"),
    content: getString(formData, "content"),
    tagIds: getStringArray(formData, "tagIds"),
  });

  revalidatePath("/");
  redirect(`/t/${topic.slug}`);
}

export async function createReplyAction(formData: FormData) {
  const user = await requireUser();
  const topicId = getString(formData, "topicId");
  const created = await createReply(user, {
    topicId,
    content: getString(formData, "content"),
    parentPostId: getString(formData, "parentPostId") || undefined,
  });

  const topic = await prisma.topic.findUniqueOrThrow({
    where: { id: topicId },
    select: { slug: true },
  });

  revalidatePath(`/t/${topic.slug}`);
  redirect(`/t/${topic.slug}#post-${created.id}`);
}

export async function deletePostAction(formData: FormData) {
  const user = await requireUser();
  await deletePost(user, getString(formData, "postId"));
  const path = getString(formData, "path") || "/";
  revalidatePath(path);
  redirect(path);
}

export async function recoverPostAction(formData: FormData) {
  const user = await requireUser();
  await recoverPost(user, getString(formData, "postId"));
  const path = getString(formData, "path") || "/";
  revalidatePath(path);
  redirect(path);
}

export async function toggleLikeAction(formData: FormData) {
  const user = await requireUser();
  await toggleReaction(user, getString(formData, "postId"));
  const path = getString(formData, "path") || "/";
  revalidatePath(path);
  redirect(path);
}

export async function toggleBookmarkAction(formData: FormData) {
  const user = await requireUser();
  await toggleBookmark(user, getString(formData, "targetType") as "TOPIC" | "POST", getString(formData, "targetId"));
  const path = getString(formData, "path") || "/";
  revalidatePath(path);
  redirect(path);
}

export async function flagContentAction(formData: FormData) {
  const user = await requireUser();
  await flagContent(user, {
    postId: getString(formData, "postId") || undefined,
    topicId: getString(formData, "topicId") || undefined,
    reasonCode: getString(formData, "reasonCode"),
    details: getString(formData, "details") || undefined,
  });
  const path = getString(formData, "path") || "/";
  revalidatePath(path);
  redirect(path);
}

export async function markNotificationAction(formData: FormData) {
  const user = await requireUser();
  await markNotification(user, getString(formData, "notificationId"), getBoolean(formData, "read"));
  revalidatePath("/notifications");
  redirect("/notifications");
}

export async function updateNotificationPreferencesAction(formData: FormData) {
  const user = await requireUser();
  await updateNotificationPreferences(user, {
    notifyOnReply: getBoolean(formData, "notifyOnReply"),
    notifyOnMention: getBoolean(formData, "notifyOnMention"),
    notifyOnLike: getBoolean(formData, "notifyOnLike"),
    notifyOnPrivateMessage: getBoolean(formData, "notifyOnPrivateMessage"),
    notifyOnModeratorAction: getBoolean(formData, "notifyOnModeratorAction"),
    emailDigestEnabled: getBoolean(formData, "emailDigestEnabled"),
  });
  revalidatePath("/notifications");
  redirect("/notifications");
}

export async function createThreadAction(formData: FormData) {
  const user = await requireUser();
  const ids = getString(formData, "participantIds")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const thread = await createPrivateThread(user, {
    participantIds: ids,
    subject: getString(formData, "subject") || undefined,
    body: getString(formData, "body"),
  });

  revalidatePath("/messages");
  redirect(`/messages/${thread.id}`);
}

export async function sendMessageAction(formData: FormData) {
  const user = await requireUser();
  const threadId = getString(formData, "threadId");
  await sendMessage(user, {
    threadId,
    body: getString(formData, "body"),
  });
  revalidatePath(`/messages/${threadId}`);
  redirect(`/messages/${threadId}`);
}

export async function performModerationActionAction(formData: FormData) {
  const user = await requireUser();
  await performModerationAction(user, {
    targetType: getString(formData, "targetType"),
    targetId: getString(formData, "targetId"),
    actionType: getString(formData, "actionType"),
    reason: getString(formData, "reason"),
    categoryId: getString(formData, "categoryId") || undefined,
    flagId: getString(formData, "flagId") || undefined,
  });

  revalidatePath("/moderation");
  revalidatePath("/admin");
  redirect("/moderation");
}

export async function createCategoryAction(formData: FormData) {
  const user = await requireStaffUser();
  await createCategory(user, {
    name: getString(formData, "name"),
    slug: getString(formData, "slug"),
    description: getString(formData, "description"),
    visibility: getString(formData, "visibility"),
    color: getString(formData, "color"),
    minTrustLevelToPost: getString(formData, "minTrustLevelToPost"),
    requireTagCount: getString(formData, "requireTagCount"),
  });

  revalidatePath("/admin");
  redirect("/admin");
}

export async function createTagAction(formData: FormData) {
  const user = await requireUser();
  await createTag(user, {
    name: getString(formData, "name"),
    slug: getString(formData, "slug"),
    description: getString(formData, "description") || undefined,
    color: getString(formData, "color"),
  });

  revalidatePath("/admin");
  redirect("/admin");
}

export async function refreshAdminAction() {
  const user = await requireStaffUser();
  await getAdminDashboard(user);
  revalidatePath("/admin");
}
