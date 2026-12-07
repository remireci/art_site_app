import type { Metadata } from "next";
import Link from "next/link";
import { getMapData } from "@/lib/map/getMapData";
import MapClient from "./MapClient";

export const revalidate = 300;

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ city?: string | string[] }>;
};

const headings: Record<string, string> = {
  en: "Art exhibitions on the map",
  fr: "Les expositions d'art sur la carte",
  nl: "Kunsttentoonstellingen op de kaart",
};

const titles: Record<string, string> = {
  en: "Art Exhibitions Map – Museums & Galleries in Europe",
  fr: "Carte des expositions d'art – Musées et galeries en Europe",
  nl: "Kaart met kunsttentoonstellingen – Musea en galeries in Europa",
};

const descriptions: Record<string, string> = {
  en: "Discover current and upcoming art exhibitions across Europe. Explore museums and galleries on an interactive map, or search by city to find exhibitions near you.",
  fr: "Découvrez les expositions d'art en cours et à venir en Europe. Explorez les musées et galeries sur une carte interactive ou recherchez une ville.",
  nl: "Ontdek actuele en toekomstige kunsttentoonstellingen in Europa. Verken musea en galeries op een interactieve kaart of zoek op stad.",
};

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params;
  const locale = params.locale;

  return {
    title: titles[locale] ?? titles.en,
    description: descriptions[locale] ?? descriptions.en,

    alternates: {
      canonical: `https://www.artnowdatabase.eu/${locale}/map`,
      languages: {
        en: "https://www.artnowdatabase.eu/en/map",
        fr: "https://www.artnowdatabase.eu/fr/map",
        nl: "https://www.artnowdatabase.eu/nl/map",
        "x-default": "https://www.artnowdatabase.eu/en/map",
      },
    },

    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function MapPage(props: PageProps) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const { locations, exhibitions } = await getMapData();

  const locale = params.locale;

  const initialCity =
    typeof searchParams?.city === "string" ? searchParams.city : "";

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8">
      <header className="mb-6">
        <h1 className="mb-3 text-2xl font-light text-slate-700">
          {headings[locale] ?? headings.en}
        </h1>

        <p className="max-w-3xl text-sm text-slate-600">
          {descriptions[locale] ?? descriptions.en}
        </p>
      </header>

      <MapClient
        locations={locations}
        exhibitions={exhibitions}
        locale={locale}
        initialCity={initialCity}
      />

      <nav className="mt-8 text-sm text-slate-600">
        <p className="mb-3">Explore exhibitions by:</p>
        <div className="flex gap-6">
          <Link
            href={`/${locale}/exhibitions/cities`}
            className="underline underline-offset-4"
          >
            Cities
          </Link>
          <Link
            href={`/${locale}/exhibitions/locations`}
            className="underline underline-offset-4"
          >
            Locations
          </Link>
        </div>
      </nav>
    </main>
  );
}
