import { NextResponse } from "next/server";
import { getInstitutionAccess } from "@/lib/auth/institution";
import { updateUserField, updateLocationField } from "@/db/mongo";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const access = await getInstitutionAccess();

    if (!access.ok) {
      return NextResponse.json(
        { error: "Access denied" },
        { status: access.status },
      );
    }

    const { user, institution } = access;

    return NextResponse.json({
      user: {
        email: user.email,
        name: user.name || null,
        role: user.role || "user",
      },
      location: {
        location: institution.location,
        description: institution.description,
        city: institution.city,
        mail: institution.mail,
        address: institution.address,
        phone: institution.phone,
        url: institution.url,
        exhibitions_url: institution.exhibitions_url,
        disable_scraping: institution.disable_scraping,
        check_coordinates: institution.check_coordinates,
        show: institution.show,
      },
    });
  } catch (error) {
    console.error("Dashboard API error:", error);

    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
