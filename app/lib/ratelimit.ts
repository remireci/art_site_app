import "server-only";

import { createHash } from "node:crypto";
import { incrementAuthRateLimit } from "@/db/mongo";

export async function isRateLimited(
  key: string,
  maxAttempts = 5,
  windowSecs = 600,
): Promise<boolean> {
  const windowMs = windowSecs * 1000;

  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;

  const expiresAt = new Date(windowStart + windowMs + 60_000);

  const id = createHash("sha256")
    .update(JSON.stringify([key, windowSecs, windowStart]))
    .digest("hex");

  const count = await incrementAuthRateLimit(id, expiresAt);

  return count > maxAttempts;
}
