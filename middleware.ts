import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { locales } from "./i18n.config";

const intlMiddleware = createMiddleware({
  defaultLocale: "en",
  locales,
  localeDetection: false,
});

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Technical routes bypass
  if (
    pathname.startsWith("/sitemap") ||
    pathname === "/robots.txt" ||
    pathname.startsWith("/api/sitemap")
  ) {
    return NextResponse.next();
  }

  const PUBLIC_FILE =
    /\.(js|css|png|jpg|jpeg|gif|svg|webp|ico|eot|otf|ttf|woff|woff2|json)$/;

  // Embedded maps and demos
  if (pathname.startsWith("/embed/") || pathname.startsWith("/demos/")) {
    return NextResponse.next();
  }

  // Bypass static files and internal routes
  if (
    pathname.startsWith("/pages") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/robots") ||
    PUBLIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Redirect legacy location slugs containing dots
  if (pathname.startsWith("/exhibitions/locations/")) {
    const slug = pathname.split("/exhibitions/locations/")[1];
    const decodedSlug = decodeURIComponent(slug ?? "");

    if (decodedSlug.includes(".")) {
      const sanitizedSlug = decodedSlug.replace(/\./g, "-");

      const newUrl = new URL(
        `/en/exhibitions/locations/${sanitizedSlug}`,
        request.url,
      );

      return NextResponse.redirect(newUrl);
    }
  }

  // Normalize city slugs to lowercase
  const localeMatch = pathname.match(
    /^\/(en|fr|nl)\/exhibitions\/cities\/([^/]+)/,
  );

  if (localeMatch) {
    const locale = localeMatch[1];
    const city = localeMatch[2];

    if (city !== city.toLowerCase()) {
      const newUrl = new URL(
        `/${locale}/exhibitions/cities/${city.toLowerCase()}`,
        request.url,
      );

      return NextResponse.redirect(newUrl);
    }
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: [
    "/((?!api|_next|_vercel|embed|demos|pages|sitemap|robots\\.txt|favicon\\.ico|.*\\..*).*)",
    "/exhibitions/locations/:slug*",
  ],
};
