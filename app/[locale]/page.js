import Search from "../components/Search";
import ExploreNavigation from "@/components/ExploreNavigation";
import { extractDomain } from "../utils/extractDomain";
import { shuffleArray } from "../utils/shuffleArray";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { locales } from "../../i18n.config";
import { getValidAds } from "@/lib/ads";
import Link from "next/link";
import { getMapData } from "@/lib/map/getMapData";
// export const runtime = 'edge';

// Regenerate the homepage at most every 12 hours
export const revalidate = 43200;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

function getRandomSubset(arr, count) {
  const shuffled = [...arr]; // avoid mutating the original array
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

// This helper function - normalizeExhibition - is only introduced to keep the original logic
// in the API; where search i also handling text documents;
// mayby ultimately we should separate this logic in two API's
// on client we have to be in accordance with this logic:
// {activeTab === 'list' && results && results.filter(result => result.source === 'agenda').length > 0 && (

function normalizeExhibition(exh) {
  return {
    _id: exh._id,
    title: exh.title,
    artists: exh.artists,
    location: exh.location,
    domain: exh.domain,
    url: exh.url,
    date_end_st: exh.date_end_st,
    image_reference: exh.image_reference,
    source: exh.source ?? "agenda",
    snippet: "",
  };
}

export default async function HomePage(props) {
  const params = await props.params;
  const { locale } = params;

  setRequestLocale(locale);

  const t = await getTranslations("homepage");
  // const t = await getTranslations();

  const URL =
    process.env.NODE_ENV === "production"
      ? "https://www.artnowdatabase.eu"
      : "http://localhost:3000";

  // const initialSearchTerms = [
  //   "pain",
  //   "scul",
  //   "phot",
  //   "imag",
  //   "mode",
  //   "arch",
  //   "ber",
  //   "ams",
  //   "kunsthal",
  //   "dessin",
  // ];
  // const number = initialSearchTerms.length;
  // const indexInitialSearch = Math.floor(Math.random(number) * number);
  // const initialSearchTerm = initialSearchTerms[indexInitialSearch];

  try {
    // const cacheOption =
    //   process.env.NODE_ENV === "development"
    //     ? { cache: "no-store" }
    //     : { next: { revalidate: 3600 } };

    // console.log("Fetching:", URL);

    // const locationsResponse = await fetch(
    //   `${URL}/api/map/locations`,
    //   cacheOption,
    // );
    // const exhibitionsResponse = await fetch(
    //   `${URL}/api/exhibitions`,
    //   cacheOption,
    // );

    const ads = await getValidAds();

    // console.log("the valid ads", ads);

    // const response = await fetch(`${URL}/api/search?terms=${initialSearchTerm}`, { cache: "no-store" });
    // const responseData = await response.json();
    // const data = responseData.data || [];
    // const randomized = shuffleArray(data);

    // console.log("the randomized", randomized);

    // if (!locationsResponse.ok || !exhibitionsResponse.ok) {
    //   throw new Error("Failed to fetch data");
    // }

    const {
      locations: filteredLocations,
      exhibitions: uniqueGroups,
      rawExhibitions: exhibitions,
    } = await getMapData();
    // console.log("Sample locations data:", locations.slice(0, 10));
    console.log("Total number of displayed exhibitions:", exhibitions.length);
    console.log(
      "Total number of displayed locations:",
      filteredLocations.length,
    );

    // const civa = exhibitions.filter(exh => exh.domain === "civa.brussels");
    // console.log(civa);

    const randomExhibitions = getRandomSubset(exhibitions, 20).map(
      normalizeExhibition,
    );

    const mosaicGroups = uniqueGroups.map((group) => ({
      domain: group.domain,
      exhibitions: group.exhibitions.map((exhibition) => ({
        title: exhibition.title,
        location: exhibition.location,
        url: exhibition.url,
        image_reference: exhibition.image_reference,
        exhibition_url: exhibition.exhibition_url,
      })),
    }));

    // const extractWords = (title) =>
    //   title
    //     .toLowerCase()
    //     .split(/\s+/) // Split by whitespace
    //     .filter((word) => word.length >= 4); // Keep words with at least 4 characters

    const locationsMap = filteredLocations.reduce((map, location) => {
      // Store array of locations per domain for multi-location case
      if (!map[location.domain]) map[location.domain] = [];
      map[location.domain].push(location);
      return map;
    }, {});

    // const groupedExhibitions = {};

    // for (const exhibition of exhibitions) {
    //   const domain = extractDomain(exhibition.url);
    //   if (!domain) continue;

    //   // Get all locations for this domain
    //   const domainLocations = locationsMap[domain] || [];

    //   // Check if any location is marked as multi-location
    //   const hasMultiLocations = domainLocations.some(
    //     (loc) => loc.hasMultipleLocations,
    //   );

    //   // Create the group key
    //   const groupKey = hasMultiLocations
    //     ? `${domain}_${exhibition.location}`
    //     : domain;

    //   // Initialize the group if it doesn't exist
    //   if (!groupedExhibitions[groupKey]) {
    //     groupedExhibitions[groupKey] = {
    //       key: groupKey,
    //       domain,
    //       location: exhibition.location,
    //       exhibitions: [], // This will directly contain the array
    //     };
    //   }
    //   // Push the exhibition directly into the array
    //   groupedExhibitions[groupKey].exhibitions.push(exhibition);
    // }

    // Now you can get your unique exhibitions if needed
    // const uniqueExhibitions = uniqueGroups.flatMap(
    //   (group) => group.exhibitions,
    // );

    // Filter for SMB museum
    // const smbGroups = uniqueGroups.filter(group => group.domain === 'smb.museum');

    // console.log("cached or not?", smbGroups);

    return (
      <div>
        {/* Desktop introduction */}
        <div className="relative z-30 hidden lg:block">
          <section
            className="
          absolute top-10
          lg:right-0 xl:left-0
          w-1/4 xl:w-1/5
          px-4
          lg:py-20 xl:py-10
          text-xs font-light text-slate-600
        "
          >
            <h1>{t("introduction")}</h1>

            <p>{t("description1")}</p>
            <p>{t("description2")}</p>

            <div className="mt-12">
              <ExploreNavigation locale={locale} />
            </div>
          </section>
        </div>

        {/* Search and results */}
        <div className="relative z-10">
          <div className="grid grid-cols-1 gap-x-4 px-5 pt-8 md:grid-cols-3 md:px-0 lg:hidden">
            <div className="mb-10 min-w-0 md:col-span-2 md:px-3">
              <div className="rounded-lg bg-slate-50 px-3 py-3">
                <ExploreNavigation locale={locale} />
              </div>
            </div>
          </div>

          <Search
            initialList={randomExhibitions}
            initialLocations={filteredLocations}
            exhibitions={mosaicGroups}
            locale={locale}
            ads={ads}
          />
        </div>
      </div>
    );
  } catch (error) {
    console.error("Error fetching homepage data:", error);
    throw error;
  }
}
