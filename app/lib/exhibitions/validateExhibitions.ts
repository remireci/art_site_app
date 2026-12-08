import "server-only";

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function isValidUrl(value: string): boolean {
  if (value === "") return true;

  try {
    const url = new URL(value);

    return (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function validateExhibition(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {
      ok: false as const,
      error: "Invalid exhibition data",
    };
  }

  const body = input as Record<string, unknown>;

  const limits = {
    title: 500,
    date_begin_st: 10,
    date_end_st: 10,
    artists: 5000,
    exhibition_url: 2048,
    city: 150,
  };

  const fields: Record<string, string> = {};

  for (const [field, maxLength] of Object.entries(limits)) {
    const value = body[field] ?? "";

    if (typeof value !== "string" || value.length > maxLength) {
      return {
        ok: false as const,
        error: `Invalid field: ${field}`,
      };
    }

    fields[field] = value.trim();
  }

  if (!fields.title) {
    return {
      ok: false as const,
      error: "Title is required",
    };
  }

  if (!isValidDate(fields.date_end_st)) {
    return {
      ok: false as const,
      error: "Invalid end date",
    };
  }

  if (fields.date_begin_st && !isValidDate(fields.date_begin_st)) {
    return {
      ok: false as const,
      error: "Invalid start date",
    };
  }

  if (fields.date_begin_st && fields.date_begin_st > fields.date_end_st) {
    return {
      ok: false as const,
      error: "End date precedes start date",
    };
  }

  if (!isValidUrl(fields.exhibition_url)) {
    return {
      ok: false as const,
      error: "Invalid exhibition URL",
    };
  }

  return {
    ok: true as const,
    fields,
  };
}
