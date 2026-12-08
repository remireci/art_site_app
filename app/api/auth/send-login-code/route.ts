import { NextResponse } from "next/server";
import { saveLoginCode, findUser, getLocationByDomain } from "@/db/mongo";
import { sendCodeEmail } from "@/lib/email/sendCodeEmail";
import { hashCode } from "@/lib/codeUtils";
import { logAuthEvent } from "@/lib/auth/logAuthEvent";
import { randomInt } from "node:crypto";
import { isRateLimited } from "@/lib/ratelimit";
import { validateEmail } from "@/lib/auth/validateEmail";
import { getEligibleInstitution } from "@/lib/auth/institution";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = validateEmail(body?.email);

  if (!email) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const code = randomInt(100000, 1000000).toString();
  const expires = new Date(Date.now() + 10 * 60 * 1000);
  const userCodeHash = hashCode(email, code);

  const forwardedFor = req.headers.get("x-forwarded-for") || "";
  const ip = forwardedFor.split(",")[0]?.trim() || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const rateEmail = email.toLowerCase();

    if (
      (await isRateLimited(`login_send_minute:${rateEmail}`, 1, 60)) ||
      (await isRateLimited(`login_send_hour:${rateEmail}`, 5, 3600))
    ) {
      return NextResponse.json(
        {
          error: "Too many requests. Please try again later.",
        },
        { status: 429 },
      );
    }

    const institution = await getEligibleInstitution(email);

    if (!institution) {
      return NextResponse.json(
        { error: "Institution not eligible for login." },
        { status: 403 },
      );
    }

    await saveLoginCode(email, userCodeHash, expires);
    // console.log("this the code", code);
    await logAuthEvent({
      email,
      ip,
      userAgent,
      type: "code_sent",
      success: true,
      timestamp: Date.now(),
    });
    await sendCodeEmail(email, code);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error sending login code:", err);

    await logAuthEvent({
      email,
      ip,
      userAgent,
      type: "code_sent",
      success: false,
      error: err instanceof Error ? err.message : String(err),
      timestamp: Date.now(),
    });

    return NextResponse.json(
      { error: "Failed to send verification code." },
      { status: 500 },
    );
  }
}
