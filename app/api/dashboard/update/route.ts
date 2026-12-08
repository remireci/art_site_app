import { NextResponse } from "next/server";
import { getInstitutionAccess } from "@/lib/auth/institution";
import { updateUserField, updateLocationField } from "@/db/mongo";

const USER_FIELDS = new Map([["name", 150]]);

const LOCATION_TEXT_FIELDS = new Map([
  ["location", 300],
  ["description", 10000],
  ["city", 150],
  ["mail", 254],
  ["address", 500],
  ["phone", 100],
]);

const LOCATION_BOOLEAN_FIELDS = new Set([
  "disable_scraping",
  "check_coordinates",
]);

export async function POST(req: Request) {
  try {
    const access = await getInstitutionAccess();

    if (!access.ok) {
      return NextResponse.json(
        { error: "Access denied" },
        { status: access.status },
      );
    }

    const { session, user, institution } = access;

    const body = await req.json().catch(() => null);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 },
      );
    }

    const { section, field, value } = body;

    if (typeof section !== "string" || typeof field !== "string") {
      return NextResponse.json(
        { error: "Invalid field or section" },
        { status: 400 },
      );
    }

    if (section === "user") {
      const maxLength = USER_FIELDS.get(field);

      if (maxLength === undefined) {
        return NextResponse.json(
          { error: "Field is not editable" },
          { status: 403 },
        );
      }

      if (typeof value !== "string" || value.length > maxLength) {
        return NextResponse.json(
          { error: "Invalid field value" },
          { status: 400 },
        );
      }

      const result = await updateUserField(session.email, field, value.trim());

      if (!result || result.matchedCount !== 1) {
        return NextResponse.json({ error: "Update failed" }, { status: 404 });
      }
    } else if (section === "location") {
      if (!user.locationId) {
        return NextResponse.json(
          { error: "No associated institution" },
          { status: 403 },
        );
      }

      let validatedValue: string | boolean;

      const maxLength = LOCATION_TEXT_FIELDS.get(field);

      if (maxLength !== undefined) {
        if (typeof value !== "string" || value.length > maxLength) {
          return NextResponse.json(
            { error: "Invalid field value" },
            { status: 400 },
          );
        }

        validatedValue = value.trim();

        if (
          field === "mail" &&
          validatedValue !== "" &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(validatedValue)
        ) {
          return NextResponse.json(
            { error: "Invalid email address" },
            { status: 400 },
          );
        }
      } else if (LOCATION_BOOLEAN_FIELDS.has(field)) {
        if (typeof value !== "boolean") {
          return NextResponse.json(
            { error: "Expected a boolean value" },
            { status: 400 },
          );
        }

        validatedValue = value;
      } else if (field === "show" && value === false) {
        validatedValue = false;
      } else {
        return NextResponse.json(
          { error: "Field is not editable" },
          { status: 403 },
        );
      }

      const result = await updateLocationField(
        institution._id,
        field,
        validatedValue,
      );

      if (!result || result.matchedCount !== 1) {
        return NextResponse.json(
          { error: "Institution not found" },
          { status: 404 },
        );
      }
    } else {
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Dashboard update error:", error);

    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
