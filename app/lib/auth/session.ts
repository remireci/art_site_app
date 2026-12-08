import "server-only";

import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";

import {
  saveAuthSession,
  findAuthSession,
  deleteAuthSession,
} from "@/db/mongo";

export const SESSION_COOKIE_NAME = "auth_token";

export const SESSION_MAX_AGE = 60 * 60 * 24;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isValidToken(token: string): boolean {
  return /^[a-f0-9]{64}$/.test(token);
}

export async function createSession(email: string): Promise<string> {
  const token = randomBytes(32).toString("hex");

  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000);

  await saveAuthSession(hashToken(token), email, expiresAt);

  return token;
}

export async function getSession(): Promise<{
  email: string;
} | null> {
  const cookieStore = await cookies();

  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token || !isValidToken(token)) {
    return null;
  }

  const session = await findAuthSession(hashToken(token));

  if (!session || typeof session.email !== "string") {
    return null;
  }

  return {
    email: session.email,
  };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();

  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token && isValidToken(token)) {
    await deleteAuthSession(hashToken(token));
  }
}
