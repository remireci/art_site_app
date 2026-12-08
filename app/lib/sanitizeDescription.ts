import "server-only";
import sanitizeHtml from "sanitize-html";

export function sanitizeDescription(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  return sanitizeHtml(value, {
    allowedTags: [
      "p",
      "br",
      "b",
      "strong",
      "i",
      "em",
      "u",
      "ul",
      "ol",
      "li",
      "blockquote",
      "h2",
      "h3",
      "h4",
    ],
    allowedAttributes: {},
    disallowedTagsMode: "discard",
  });
}
