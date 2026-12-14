import { getExhibitionsForCity } from "@/db/mongo";
import Image from "next/image";
import { Metadata } from "next";
import { formatDate } from "@/utils/formatDate";
import AdsColumn from "@/components/AdsColumn";
import { getValidAds } from "@/lib/ads";
import { getOptimizedSrc } from "@/utils/getOptimizedSrc";
import { getCanonicalCityName } from "@/utils/getCanonicalCityName";
import VenueFilter from "@/components/VenueFilter";
import { interleaveByVenue } from "@/utils/interleaveByVenue";
import { getDisplayVenueGroup } from "@/utils/getDisplayVenueGroup";
import { setRequestLocale } from "next-intl/server";
import { locales } from "../../../../../i18n.config";
import { sanitizeDescription } from "../../../../lib/sanitizeDescription";
// import {
//   SEO_CITY_ROUTE_BY_CITY_SLUG,
//   THIS_WEEK_CITY_ROUTE_BY_CITY_SLUG,
// } from "@/data/city-seo-config";
import Link from "next/link";

export const revalidate = 43200;
export const dynamicParams = true;

type Exhibition = {
  _id: string | { toString: () => string };
  domain?: string;
  title?: string;
  location?: string;
  city?: string;
  description?: string;
  artists?: string;
  date_begin_st?: string;
  date_end_st?: string;
  image_reference?: string[];
  exhibition_url?: string;
  url?: string;

  venue_group?: "gallery_art_space" | "museum_institution" | null;
};

function normalizeCitySlugForSeo(slug: string) {
  const lower = slug.toLowerCase();
  if (lower === "brussel") return "brussels";
  if (lower === "zürich") return "zurich";
  return lower;
}

export function generateStaticParams() {
  return locales.map((locale) => ({
    locale,
    city: "brussels",
  }));
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string; city: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const { locale, city: slug } = params;

  // Load locale-specific messages
  let messages;
  try {
    messages = (
      await import(`../../../../../locales/${locale}/exhibitions.json`)
    ).default;
  } catch (error) {
    // Fallback to English if locale messages are not found
    messages = (await import(`../../../../../locales/en/exhibitions.json`))
      .default;
  }

  const serverSideExhibitions = await getExhibitionsForCity(slug);
  const exhibitions = serverSideExhibitions.exhibitions;
  // const cityName = exhibitions[0]?.city;
  const cityName = await getCanonicalCityName(slug, exhibitions);

  // Get the first exhibition with an image in this city
  const exhibitionWithImage = exhibitions.find(
    (loc: Exhibition) =>
      Array.isArray(loc.image_reference) && loc.image_reference.length > 0,
  );

  const image = exhibitionWithImage?.image_reference?.[0];
  // const imageName = image.split("?")[0].split("agenda/")[1];
  const optimizedUrl = getOptimizedSrc(image);
  let imageAlt = "";

  if (exhibitionWithImage) {
    imageAlt = `${exhibitionWithImage.title} at ${exhibitionWithImage.location} in ${cityName}`;
  }

  const baseUrl = "https://www.artnowdatabase.eu";
  const canonicalUrl = `${baseUrl}/${locale}/exhibitions/cities/${slug}`;
  const title = `${messages.cities.meta_title_a} ${cityName} ${messages.cities.meta_title_b}`;
  const description = `${messages.cities.meta_description || "Discover art exhibitions"} ${cityName}.`;

  const metadata: Metadata = {
    title: title,
    description: description,
    keywords: `${messages.cities.meta_keywords} ${cityName}`,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        en: `https://www.artnowdatabase.eu/en/exhibitions/cities/${slug}`,
        fr: `https://www.artnowdatabase.eu/fr/exhibitions/cities/${slug}`,
        nl: `https://www.artnowdatabase.eu/nl/exhibitions/cities/${slug}`,
        "x-default": `https://www.artnowdatabase.eu/en/exhibitions/cities/${slug}`,
      },
    },
    openGraph: {
      title: title,
      description: description,
      url: canonicalUrl,
      type: "website",
      siteName: "Art Now Database",
      ...(exhibitionWithImage && {
        images: [
          {
            url: optimizedUrl,
            width: 1200,
            height: 630,
            alt: imageAlt,
          },
        ],
      }),
    },
    twitter: {
      card: "summary_large_image",
      title: title,
      description: description,
      ...(exhibitionWithImage && { images: [optimizedUrl] }),
    },
    robots: {
      index: true,
      follow: true,
    },
    metadataBase: new URL(baseUrl),
  };

  // Add image alt text if available
  if (exhibitionWithImage) {
    metadata.other = {
      "image:alt": imageAlt,
    };
  }

  return metadata;
}

type Ad = {
  image_url: string;
  link: string;
  title: string;
};

export default async function CityPage(props: {
  params: Promise<{ locale: string; city: string }>;
}) {
  const params = await props.params;
  const { locale, city: slug } = params;

  setRequestLocale(locale);

  const messages = await import(
    `../../../../../locales/${locale}/exhibitions.json`
  ).then((m) => m.default);

  const serverSideExhibitions = await getExhibitionsForCity(slug);

  const exhibitions = serverSideExhibitions.exhibitions;
  // const city = exhibitions[0]?.city;
  const city = await getCanonicalCityName(slug, exhibitions);

  const today = new Date();

  const currentExhibitions = exhibitions
    .filter((exhibition: Exhibition) => {
      if (!exhibition.date_begin_st || !exhibition.date_end_st) {
        return false;
      }

      const startDate = new Date(exhibition.date_begin_st);
      const endDate = new Date(exhibition.date_end_st);

      return startDate <= today && endDate >= today;
    })
    .sort((a: Exhibition, b: Exhibition) => {
      const dateA = new Date(a.date_end_st ?? "").getTime();
      const dateB = new Date(b.date_end_st ?? "").getTime();

      return dateA - dateB;
    });

  const displayedCurrentExhibitions = interleaveByVenue(currentExhibitions);

  const upcomingExhibitions = exhibitions
    .filter((exhibition: Exhibition) => {
      if (!exhibition.date_begin_st || !exhibition.date_end_st) {
        return false;
      }

      const startDate = new Date(exhibition.date_begin_st);
      const endDate = new Date(exhibition.date_end_st);

      return startDate > today && endDate >= startDate;
    })
    .sort((a: Exhibition, b: Exhibition) => {
      const dateA = new Date(a.date_begin_st ?? "").getTime();
      const dateB = new Date(b.date_begin_st ?? "").getTime();

      return dateA - dateB;
    });

  const pastExhibitions = exhibitions
    .filter((exhibition: Exhibition) => {
      if (!exhibition.date_begin_st || !exhibition.date_end_st) {
        return false;
      }

      const startDate = new Date(exhibition.date_begin_st);
      const endDate = new Date(exhibition.date_end_st);

      return endDate < today && startDate <= endDate;
    })
    .sort((a: Exhibition, b: Exhibition) => {
      const dateA = new Date(a.date_end_st ?? "").getTime();
      const dateB = new Date(b.date_end_st ?? "").getTime();

      return dateB - dateA;
    });

  const recentPastCutoff = new Date(today);

  recentPastCutoff.setDate(recentPastCutoff.getDate() - 120);

  const recentPastExhibitions = pastExhibitions
    .filter((exhibition: Exhibition) => {
      if (!exhibition.date_end_st) {
        return false;
      }

      const endDate = new Date(exhibition.date_end_st);

      return endDate >= recentPastCutoff;
    })
    .slice(0, 30);

  const showPageNavigation =
    currentExhibitions.length + upcomingExhibitions.length > 10;

  const showVenueFilters =
    currentExhibitions.length + upcomingExhibitions.length > 8;

  // const rawAds = await getValidAds();
  // const ads: Ad[] = rawAds.map((ad) => ({
  //   image_url: ad.image_url,
  //   link: ad.link,
  //   title: ad.title,
  // }));
  // const normalizedSlug = normalizeCitySlugForSeo(slug);
  // const seoCityRoute = SEO_CITY_ROUTE_BY_CITY_SLUG[normalizedSlug];
  // const thisWeekRoute = THIS_WEEK_CITY_ROUTE_BY_CITY_SLUG[normalizedSlug];

  if (!exhibitions || exhibitions.length === 0) {
    return (
      <main className="flex flex-col items-center p-4 min-h-screen">
        <div className="mt-20">
          <h1 className="text-gray-500">{`We couldn't find any exhibitions in ${city}.`}</h1>
        </div>
        <div className="p-1 lg:w-1/5 h-8 my-20 bg-[#87bdd8] hover:bg-blue-800 text-sm text-slate-100 rounded flex items-center justify-center">
          <form action="/" method="GET">
            <input type="hidden" name="city" value={city} />
            <button
              type="submit"
              className="text-xl w-auto uppercase hover:text-gray-600"
            >
              Show on map
            </button>
          </form>
          {/* <a href={`/?city=${city}`}>
                <p className="text-xl w-auto uppercase hover:text-gray-600">
                    See the Map
                </p>
            </a> */}
        </div>
      </main>
    );
  }

  const validCities = ["N/A", "null", "", "-", "Unknown"];

  const validCity = exhibitions.find(
    (exhibition) => exhibition.city && !validCities.includes(exhibition.city),
  )?.city;

  // const formatDate = (dateStr: string) => {
  //   if (!dateStr || typeof dateStr !== "string" || !dateStr.includes("-")) {
  //     return "Invalid Date"; // or return an empty string, or handle as needed
  //   }
  //   const [year, month, day] = dateStr.split("-");
  //   return `${day}-${month}-${year}`;
  // };

  return (
    <div className="main-container flex flex-wrap min-h-screen overflow-auto mt-20">
      <div className="w-1/3 px-1 my-1 sm:w-full sm:px-1 sm:my-1 md:w-1/2 md:px-1 md:my-1 lg:px-1 lg:my-1 xl:w-1/5 hidden xl:block h-14 lg:h-40"></div>
      <div className="flex flex-col justify-center items-center w-full text-slate-800 px-1 mb-8 sm:w-full sm:px-1 sm:my-1 md:w-2/3 md:px-1 md:my-1 lg:px-1 lg:my-1 xl:w-2/5">
        {exhibitions.length > 0 ? (
          <div>
            <h1>
              {/* <Modal url={data[0].url} location={data[0].location} /> */}
              {/* Display city only if it's valid */}
              {city && (
                <span className="text-xl md:text-2xl text-gray-600 uppercase">
                  {`${messages.cities.page_title} ${city}`}
                </span>
              )}
            </h1>
            <p className="max-w-3xl mt-4 text-gray-700 text-sm md:text-base">
              {`${messages.cities.page_description.replace(/{{city}}/g, validCity || city)}`}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <div className="mt-4">
                <Link
                  href={`/${locale}/map?city=${encodeURIComponent(city)}`}
                  prefetch={false}
                  className="inline-flex items-center rounded border border-gray-300 px-4 py-2 text-sm text-gray-700 transition-colors hover:bg-slate-100"
                >
                  Explore {city} on the map
                </Link>
              </div>
              {/* {seoCityRoute && (
                <div className="mt-4 flex flex-wrap gap-3">
                  <div>
                    <Link
                      href={`/${locale}/${seoCityRoute}`}
                      className="rounded bg-[#87bdd8] px-4 py-2 text-sm text-white hover:bg-blue-800"
                    >
                      See a curated overview of exhibitions in{" "}
                      {validCity || city}{" "}
                    </Link>
                  </div>
                  <div>
                    {thisWeekRoute && (
                      <Link
                        href={`/${locale}/${thisWeekRoute}`}
                        className="rounded border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200"
                      >
                        See what’s on this week in {validCity || city}
                      </Link>
                    )}
                  </div>
                </div>
              )} */}
            </div>

            {/* {seoCityRoute && (
              <div className="mt-4">
                <Link
                  href={`/${locale}/${seoCityRoute}`}
                  className="text-sm text-blue-700 hover:underline"
                >
                  See a curated overview of exhibitions in {validCity || city} →
                </Link>
                {thisWeekRoute && (
                  <Link
                    href={`/${locale}/${thisWeekRoute}`}
                    className="text-sm text-blue-700 hover:underline"
                  >
                    See what’s on this week in {validCity || city} →
                  </Link>
                )}
              </div>
            )} */}
          </div>
        ) : (
          <div>
            <h1 className="text-2xl text-gray-700 font-semibold mb-4">
              {`${messages.cities.noExhibitions}`}{" "}
              {city || slug.slice(0, 1).toLocaleUpperCase() + slug.slice(1)}
            </h1>
            <p className="max-w-2xl text-gray-600">
              While we couldn&apos;t find any exhibitions happening in{" "}
              {slug.slice(0, 1).toUpperCase() +
                slug.slice(1).toLocaleLowerCase()}{" "}
              right now, the art scene is always evolving. Check back soon or
              explore exhibitions in nearby cities. You can also use our
              interactive map to discover art events across Europe.
            </p>
          </div>
        )}

        {/* <div className="w-auto p-2 bg-[#87bdd8] hover:bg-blue-800 text-sm text-slate-100 rounded flex items-center justify-center mt-10">
          <Link href={`/${locale}?city=${city}`} className="text-sm">
            {exhibitions.length > 0
              ? messages.exploreMoreExhibitions.replace(
                  "{{city}}",
                  validCity || city,
                )
              : messages.exploreExhibitions.replace(
                  "{{city}}",
                  city || slug.slice(0, 1).toLocaleUpperCase() + slug.slice(1),
                )}
          </Link>
        </div> */}
        <VenueFilter
          currentCount={currentExhibitions.length}
          upcomingCount={upcomingExhibitions.length}
          pastCount={Math.min(pastExhibitions.length, 20)}
          showPageNavigation={showPageNavigation}
          showVenueFilters={showVenueFilters}
        >
          <section id="on-now" className="w-full scroll-mt-24">
            <div className="mt-20">
              <h2 className="uppercase text-2xl tracking-widest">
                On now in {city}
              </h2>
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 justify-items-center mt-12 mb-20 w-full gap-x-6 gap-y-8">
              {displayedCurrentExhibitions.map(
                (exhibition: any, index: number) => {
                  const optimizedUrl = exhibition.image_reference?.[0]
                    ? getOptimizedSrc(exhibition.image_reference[0])
                    : null;

                  const displayVenueGroup = getDisplayVenueGroup(exhibition);

                  return (
                    <li
                      key={exhibition._id.toString()}
                      data-venue-group={displayVenueGroup}
                      className="relative group flex flex-col justify-between items-center text-center border p-4 rounded-lg shadow h-full w-full max-w-[320px]"
                    >
                      {exhibition.description && (
                        <div className="absolute z-10 inset-0 bg-white/90 backdrop-blur-sm text-gray-800 text-sm p-4 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 overflow-y-auto overflow-x-hidden mb-12 pointer-events-auto">
                          <div
                            dangerouslySetInnerHTML={{
                              __html: sanitizeDescription(
                                exhibition.description,
                              ),
                            }}
                          />
                        </div>
                      )}

                      <div className="flex flex-col mt-2 space-y-2">
                        <h3 className="text-sm italic">{exhibition.title}</h3>

                        <p className="mt-2 text-xs">
                          Until {formatDate(exhibition.date_end_st, locale)}
                        </p>
                      </div>

                      {optimizedUrl && (
                        <div className="flex flex-col space-y-4 mt-4">
                          <Image
                            priority={index === 0}
                            loading={index === 0 ? "eager" : "lazy"}
                            unoptimized
                            src={optimizedUrl}
                            alt={`${exhibition.title} at ${exhibition.location}, ${exhibition.city}`}
                            width={280}
                            height={180}
                            className="rounded-lg object-cover"
                          />
                        </div>
                      )}

                      {exhibition.artists && exhibition.artists !== "N/A" && (
                        <p className="text-xs mt-3">{exhibition.artists}</p>
                      )}

                      {exhibition.location && exhibition.location !== "N/A" && (
                        <>
                          <p className="text-xs">{exhibition.location}</p>

                          <p className="text-[11px] uppercase tracking-wide text-gray-400 mt-1">
                            {displayVenueGroup === "museum_institution"
                              ? "Museum / institution"
                              : "Gallery / art space"}
                          </p>
                        </>
                      )}
                      <div className="text-sm bg-slate-200 rounded-md z-20 p-1 mt-4">
                        <Link
                          href={exhibition.exhibition_url || exhibition.url}
                          prefetch={false}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {messages.moreInfo}
                        </Link>
                      </div>
                    </li>
                  );
                },
              )}
            </ul>
          </section>

          {upcomingExhibitions.length > 0 && (
            <>
              <section id="coming-soon" className="w-full scroll-mt-24">
                <div className="mt-12">
                  <h2 className="uppercase text-2xl tracking-widest">
                    Coming soon in {city}
                  </h2>
                </div>

                <ul className="grid grid-cols-1 md:grid-cols-2 justify-items-center mt-12 mb-20 w-full gap-x-6 gap-y-8">
                  {upcomingExhibitions.map(
                    (exhibition: Exhibition, index: number) => {
                      const optimizedUrl = exhibition.image_reference?.[0]
                        ? getOptimizedSrc(exhibition.image_reference[0])
                        : null;

                      const displayVenueGroup =
                        getDisplayVenueGroup(exhibition);

                      return (
                        <li
                          key={exhibition._id.toString()}
                          data-venue-group={displayVenueGroup}
                          className="relative group flex flex-col justify-between items-center text-center border p-4 rounded-lg shadow h-full w-full max-w-[320px]"
                        >
                          {exhibition.description && (
                            <div className="absolute z-10 inset-0 bg-white/90 backdrop-blur-sm text-gray-800 text-sm p-4 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 overflow-y-auto overflow-x-hidden mb-12 pointer-events-auto">
                              <div
                                dangerouslySetInnerHTML={{
                                  __html: sanitizeDescription(
                                    exhibition.description,
                                  ),
                                }}
                              />
                            </div>
                          )}

                          <div className="flex flex-col mt-2 space-y-2">
                            <h3 className="text-sm italic">
                              {exhibition.title}
                            </h3>

                            <p className="mt-2 text-xs">
                              {formatDate(exhibition.date_begin_st!, locale)} –{" "}
                              {formatDate(exhibition.date_end_st!, locale)}
                            </p>
                          </div>

                          {optimizedUrl && (
                            <div className="flex flex-col space-y-4 mt-4">
                              <Image
                                loading="lazy"
                                unoptimized
                                src={optimizedUrl}
                                alt={`${exhibition.title} at ${exhibition.location}, ${exhibition.city}`}
                                width={280}
                                height={180}
                                className="rounded-lg object-cover"
                              />
                            </div>
                          )}

                          {exhibition.artists &&
                            exhibition.artists !== "N/A" && (
                              <p className="text-xs mt-3">
                                {exhibition.artists}
                              </p>
                            )}

                          {exhibition.location &&
                            exhibition.location !== "N/A" && (
                              <>
                                <p className="text-xs">{exhibition.location}</p>

                                <p className="text-[11px] uppercase tracking-wide text-gray-400 mt-1">
                                  {displayVenueGroup === "museum_institution"
                                    ? "Museum / institution"
                                    : "Gallery / art space"}
                                </p>
                              </>
                            )}

                          <div className="text-sm bg-slate-200 rounded-md z-20 p-1 mt-4">
                            <Link
                              href={
                                exhibition.exhibition_url ||
                                exhibition.url ||
                                "#"
                              }
                              prefetch={false}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {messages.moreInfo}
                            </Link>
                          </div>
                        </li>
                      );
                    },
                  )}
                </ul>
              </section>
            </>
          )}
        </VenueFilter>

        {/* <div className="mt-12">
          <h2 className="uppercase text-2xl tracking-widest">{`${messages.cities.past}`}</h2>
        </div> */}
        {pastExhibitions.length > 0 && (
          <section id="past-exhibitions" className="w-full scroll-mt-24">
            <details className="mt-12 w-full">
              <summary className="cursor-pointer text-center text-sm md:text-base text-gray-500 uppercase tracking-widest">
                {messages.cities.past}
              </summary>

              <ul className="grid grid-cols-1 md:grid-cols-2 justify-items-center mt-8 mb-20 w-full gap-x-6 gap-y-8">
                {recentPastExhibitions
                  .slice(0, 20)
                  .map((exhibition: Exhibition) => (
                    <li
                      key={exhibition._id.toString()}
                      className="relative group flex flex-col justify-between items-center text-center border p-4 rounded-lg shadow h-full w-full max-w-[280px]"
                    >
                      {exhibition.description && (
                        <div className="absolute z-10 inset-0 bg-white/90 backdrop-blur-sm text-gray-800 text-sm p-4 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 overflow-y-auto overflow-x-hidden mb-12 pointer-events-auto">
                          <div
                            dangerouslySetInnerHTML={{
                              __html: sanitizeDescription(
                                exhibition.description,
                              ),
                            }}
                          />
                        </div>
                      )}

                      <h3 className="text-sm italic">{exhibition.title}</h3>

                      <p className="mt-2 text-xs">
                        Ended {formatDate(exhibition.date_end_st!, locale)}
                      </p>

                      {exhibition.location && exhibition.location !== "N/A" && (
                        <p className="text-xs mt-3">{exhibition.location}</p>
                      )}
                    </li>
                  ))}
              </ul>
            </details>
          </section>
        )}

        {/* 

            <div className="md:w-2/3 lg:w-1/3 text-slate-200 min-h-screen flex flex-col justify-end">
                <div>
                    {data.length > 0 &&
                        <p className="mt-4">{exhibitions[0].description}
                        </p>}
                </div>
            </div> */}
      </div>
      {/* <div className="ads-container flex flex-col items-center w-full px-1 my-1 sm:px-1 sm:my-1 md:px-1 md:my-1 md:w-1/3 lg:px-1 lg:my-1 xl:w-2/5">

                <AdsColumn
                    ads={ads}
                />
            </div> */}
    </div>
  );
}
