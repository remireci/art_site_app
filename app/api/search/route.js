import { NextResponse } from "next/server";
import { searchAgendaItems } from "@/db/mongo";
import { getPublicExhibitionFilter } from "@/lib/map/getPublicExhibitionFilter";

const SEARCH_PROJECTION = {
  _id: 1,
  title: 1,
  artists: 1,
  location: 1,
  domain: 1,
  url: 1,
  date_end_st: 1,
  image_reference: 1,
  exhibition_url: 1,
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const query = (searchParams.get("terms") || "").trim();

    if (!query) {
      return NextResponse.json({ data: [] });
    }

    if (query.length > 200) {
      return NextResponse.json(
        { error: "Search query too long" },
        { status: 400 },
      );
    }

    const terms = query.match(/"[^"]*"|[^\s"]+/g) || [];

    if (terms.length > 6) {
      return NextResponse.json(
        { error: "Too many search terms" },
        { status: 400 },
      );
    }

    const conditions = [];

    for (const rawTerm of terms) {
      const isPhrase = rawTerm.startsWith('"') && rawTerm.endsWith('"');

      const term = (isPhrase ? rawTerm.slice(1, -1) : rawTerm).trim();

      if (!term) continue;

      if (term.length > 100) {
        return NextResponse.json(
          { error: "Search term too long" },
          { status: 400 },
        );
      }

      const escaped = escapeRegex(term);

      const fields = isPhrase
        ? ["title", "subtitle", "text", "url", "city"]
        : ["title", "location", "artists", "url", "city"];

      conditions.push({
        $or: fields.map((field) => ({
          [field]: {
            $regex: escaped,
            $options: "i",
          },
        })),
      });
    }

    if (conditions.length === 0) {
      return NextResponse.json({ data: [] });
    }

    const exhibitions = await searchAgendaItems(
      {
        $and: [getPublicExhibitionFilter(), ...conditions],
      },
      SEARCH_PROJECTION,
    );

    const data = exhibitions.map((exhibition) => ({
      ...exhibition,
      source: "agenda",
      snippet: "",
    }));

    return NextResponse.json({ data });
  } catch (error) {
    console.error("Search failed:", error);

    return NextResponse.json(
      { error: "Unable to complete search" },
      { status: 500 },
    );
  }
}
