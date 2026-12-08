import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getInstitutionAccess } from "@/lib/auth/institution";
import { validateExhibition } from "@/lib/exhibitions/validateExhibitions";
import { updateInstitutionExhibition } from "@/db/mongo";

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const access = await getInstitutionAccess();

    if (!access.ok) {
      return NextResponse.json(
        { success: false, error: "Access denied" },
        { status: access.status },
      );
    }

    const { id } = await props.params;

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid exhibition ID" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Invalid request" },
        { status: 400 },
      );
    }

    let fields: Record<string, string | boolean>;

    // Separate visibility operation.
    if (Object.keys(body).length === 1 && typeof body.show === "boolean") {
      fields = { show: body.show };
    } else {
      const validation = validateExhibition(body);

      if (!validation.ok) {
        return NextResponse.json(
          {
            success: false,
            error: validation.error,
          },
          { status: 400 },
        );
      }

      fields = {
        ...validation.fields,
        origin: "USER",
      };
    }

    const result = await updateInstitutionExhibition(
      new ObjectId(id),
      access.institution.domain,
      fields,
    );

    if (result.matchedCount !== 1) {
      return NextResponse.json(
        {
          success: false,
          error: "Exhibition not found or update not permitted",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating exhibition:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to update exhibition",
      },
      { status: 500 },
    );
  }
}
