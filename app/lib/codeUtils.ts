import "server-only";
import { createHmac } from "node:crypto";

export function hashCode(email: string, code: string): string {
  const secret = process.env.LOGIN_CODE_SECRET;

  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
    throw new Error("Invalid LOGIN_CODE_SECRET configuration");
  }

  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update(JSON.stringify([email, code]))
    .digest("hex");
}
