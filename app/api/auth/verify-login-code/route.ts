import { NextResponse } from "next/server";
import { checkLoginCode, getOrCreateInstitutionUser } from "@/db/mongo";
import { isRateLimited } from "@/lib/ratelimit";
import { logAuthEvent } from "@/lib/auth/logAuthEvent";
import {
  createSession,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
} from "@/lib/auth/session";
import { validateEmail } from "@/lib/auth/validateEmail";
import { getEligibleInstitution } from "@/lib/auth/institution";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = validateEmail(body?.email);
    const code = body?.code;
    const ip = req.headers.get("x-forwarded-for") || "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    if (!email || typeof code !== "string" || !/^[0-9]{6}$/.test(code)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email or login code",
        },
        { status: 400 },
      );
    }

    const rateKey = `login_attempt:${email.toLowerCase()}`;
    if (await isRateLimited(rateKey, 5, 600)) {
      await logAuthEvent({
        email,
        ip,
        userAgent,
        type: "rate_limited",
        success: false,
        error: "Too many attempts",
      });

      return NextResponse.json(
        { success: false, error: "Too many attempts. Try to signup again." },
        { status: 429 },
      );
    }

    const institution = await getEligibleInstitution(email);

    if (!institution) {
      return NextResponse.json(
        {
          success: false,
          error: "Institution not eligible for login.",
        },
        { status: 403 },
      );
    }

    const data = await checkLoginCode(email, code);

    if (!data.valid) {
      await logAuthEvent({
        email,
        ip,
        userAgent,
        type: "code_verified",
        success: false,
        error: data.reason || "Invalid code",
      });

      return NextResponse.json(
        { success: false, error: data.reason || "Invalid code." },
        { status: 401 },
      );
    }

    const user = await getOrCreateInstitutionUser(email, institution._id);

    if (
      !user ||
      !user.locationId ||
      String(user.locationId) !== String(institution._id)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Institutional membership could not be verified.",
        },
        { status: 403 },
      );
    }

    await logAuthEvent({
      email,
      ip,
      userAgent,
      type: "code_verified",
      success: true,
    });
    const sessionToken = await createSession(email);

    const res = NextResponse.json({ success: true, email });

    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });

    return res;
  } catch (err) {
    console.error("Login verification failed:", err);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to complete login.",
      },
      { status: 500 },
    );
  }
}
