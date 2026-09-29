import { NextResponse } from "next/server";

import { getCurrentUser, publicUser } from "@/lib/auth";

export function ok(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(error: unknown, status = 400) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return NextResponse.json({ error: message }, { status });
}

export async function requireApiUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required.");
  }
  return user;
}

export function serializeUser(user: {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  createdAt: Date;
  trustLevelLevel?: number;
  email?: string;
}) {
  return {
    ...publicUser({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl ?? null,
      bio: user.bio ?? null,
      createdAt: user.createdAt,
    }),
    email: user.email,
    trustLevelLevel: user.trustLevelLevel,
  };
}
