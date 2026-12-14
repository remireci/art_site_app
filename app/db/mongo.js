import { hashCode } from "@/lib/codeUtils";
import { MongoClient, ObjectId } from "mongodb";
import { cache } from "react";
import clientPromise from "@/lib/mongoClient";

/**
 * @typedef {"gallery_art_space" | "museum_institution"} VenueGroup
 */

/**
 * @typedef {Object} ExhibitionDoc
 * @property {*} _id
 * @property {string=} domain
 * @property {string=} title
 * @property {string=} location
 * @property {string=} city
 * @property {string=} description
 * @property {string=} artists
 * @property {string=} date_begin_st
 * @property {string=} date_end_st
 * @property {string[]=} image_reference
 * @property {string=} exhibition_url
 * @property {string=} url
 * @property {boolean=} show
 * @property {VenueGroup|null=} venue_group
 */

// Connection URI
const uri = process.env.MONGODB_URI;

if (!uri) throw new Error("MongoDB uri is not defined");

// Database and collection names
const dbNameTexts = "d_art_w_texts_r";
const collectionNameTexts = "DWR_Texts";

const dbNameAgenda = "Agenda";
const collectionNameAgenda = "Agenda_AI";
const collectionNameLocations = "Locations";
const collectionCities = "city_mapping";

const dbNameUsers = "usersDb";
const collectionNameUsers = "users";
const collectionNameLoginCodes = "loginCodes";
const collectionNameAuthLogs = "authLogs";

// Function to connect to MongoDB and retrieve documents from the "texts" collection
export async function getDocuments(query, skip, pageSize) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameTexts);
    const collection = database.collection(collectionNameTexts);

    // Fetch documents with pagination
    const documents = await collection
      .find(query)
      .skip(skip) // Skip documents based on the current page
      .limit(pageSize) // Limit the number of documents per page
      .toArray();

    return documents;
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    throw error;
  }
}

export async function getDocumentById(id) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameTexts);
    const collection = database.collection(collectionNameTexts);

    const query = { _id: new ObjectId(id) };

    // Fetch documents with pagination
    const text = await collection.findOne(query);

    return text;
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    throw error;
  }
}

// export async function getDocuments(query) {
//   const client = new MongoClient(uri);

//   try {
//     await client.connect();
//     console.log('Connected to MongoDB');

//     const database = client.db(dbNameTexts);
//     const collection = database.collection(collectionNameTexts);

//     // Perform the query, adjust as needed
//     const documents = await collection.find(query).toArray();

//     return documents;
//   } catch (error) {
//     console.error('Error connecting to MongoDB:', error);
//     throw error;
//   } finally {
//     await client.close();
//     console.log('Disconnected from MongoDB');
//   }
// }

// Function to connect to MongoDB and retrieve Agenda items
export async function getAgendaItems(query, projection = {}) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection = database.collection(collectionNameAgenda);

    // Perform the query, adjust as needed
    const documents = await collection.find(query, { projection }).toArray();

    return documents;
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    throw error;
  }
}

export async function searchAgendaItems(query, projection) {
  const client = await clientPromise;

  const collection = client.db(dbNameAgenda).collection(collectionNameAgenda);

  return collection
    .find(query, { projection })
    .limit(100)
    .maxTimeMS(2000)
    .toArray();
}

export const getExhibitionsByDomain = async (domain, options = {}) => {
  const {
    includeHidden = false,
    includePast = false,
    includeFuture = false,
  } = options ?? {};

  // console.log("🌀 MongoDB query executing for domain:", domain);
  const client = await clientPromise;
  try {
    // await client.connect();
    const database = client.db(dbNameAgenda);
    const collection = database.collection(collectionNameAgenda);

    const todayISO = new Date().toISOString(); // Get today's date in ISO format

    const query = {
      domain,
      image_reference: {
        $exists: true,
        $ne: [], // Exclude empty arrays
      },
    };

    // Handle visibility
    if (!includeHidden) {
      query.show = { $ne: false };
    }

    // Handle date filtering
    const dateConditions = [];

    if (!includePast) {
      // Only include exhibitions ending in the future
      query.date_end_st = { $gte: todayISO };
    }

    if (!includeFuture) {
      // Only include exhibitions that already started
      dateConditions.push({ date_begin_st: { $lte: todayISO } });
      dateConditions.push({ date_begin_st: null });
    }

    if (dateConditions.length > 0) {
      query.$or = dateConditions;
    }

    // console.log("MongoDB query:", JSON.stringify(query, null, 2));

    const exhibitions = await collection.find(query).toArray();

    // console.log("MongoDB query executed:", exhibitions);

    return exhibitions;
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    throw error;
  }
};

function normalizeCity(city) {
  if (typeof city !== "string" || city.trim() === "") {
    console.error("Invalid city name provided:", city);
    return "";
  }

  // Decode URL-encoded string if necessary
  const decodedCity = decodeURIComponent(city);

  // Normalize the city name
  const normalized = decodedCity
    .replace(/\d+[A-Z]*\s*\|\s*/i, "") // Remove leading numbers and pipe separator (e.g., '16E | ')
    .replace(/\s*\|.*$/, "") // Remove country or extra details after '|' (e.g., '| FRANCE')
    .trim(); // Trim whitespace

  return normalized;
}

function escapeRegExp(str) {
  // Escape special regex characters (e.g., ".", "|", "(", etc.)
  return str.replace(/[.*+?^=!:${}()|\[\]\/\\]/g, "\\$&");
}

// function escapeRegExp(value) {
//   return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// }

export async function getExhibitionsByCity(city) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection = database.collection(collectionNameAgenda);

    const todayISO = new Date().toISOString(); // Get today's date in ISO format

    // Normalize input domain (strip http, https, www)
    const normalizedCity = normalizeCity(city);

    if (!normalizedCity) {
      console.error("City name is invalid or could not be normalized.");
      return []; // Exit if city normalization failed
    }

    const escapedCity = escapeRegExp(normalizedCity);

    console.log("the city normalized", escapedCity);

    // Construct MongoDB query
    const query = {
      city: {
        $regex: new RegExp(`^${escapedCity}(?=\s*\|.*$|$)`, "i"), // Match the city name and optionally allow extra details after |
      }, // Match city name (case-insensitive)
      date_end_st: { $gte: todayISO }, // End date must be in the future
      $or: [
        { date_begin_st: { $lte: todayISO } }, // If begin date exists, it must be in the past
        { date_begin_st: null }, // Or begin date can be missing
      ],
      show: { $ne: false }, // Exclude hidden documents
    };

    const exhibitions = await collection.find(query).toArray();

    console.log("the number of exhibitions", exhibitions.length);

    return exhibitions;

    const MIN_EXHIBITION_DURATION_DAYS = 5;
    const DAY_MS = 24 * 60 * 60 * 1000;

    const filteredExhibitions = exhibitions.filter((exhibition) => {
      if (!exhibition.date_begin_st || !exhibition.date_end_st) {
        return false;
      }

      const startDate = new Date(exhibition.date_begin_st);
      const endDate = new Date(exhibition.date_end_st);

      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime())
      ) {
        return false;
      }

      // Also catches corrupted/inverted dates
      if (endDate < startDate) {
        return false;
      }

      const durationDays = (endDate.getTime() - startDate.getTime()) / DAY_MS;

      return durationDays >= MIN_EXHIBITION_DURATION_DAYS;
    });

    return filteredExhibitions;
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    throw error;
  }
}

// Functionality to add using the city_mapping_collection:

// def get_exhibitions_by_city(city_name):
//     """Fetch exhibitions by city name, considering all possible alternatives."""
//     city_mapping = city_mapping_collection.find_one({"city": city_name})

//     if city_mapping:
//         city_variants = city_mapping["alternatives"]
//     else:
//         city_variants = [city_name]  # Fallback to the input name

//     # Fetch all locations matching any of the city variants
//     locations = collection_Locations.find({"city": {"$in": city_variants}})
//     location_ids = [loc["_id"] for loc in locations]

//     # Fetch exhibitions linked to these locations
//     exhibitions = collection_Exhibitions.find({"location_id": {"$in": location_ids}})

//     return list(exhibitions)

export async function addExhibition(exhibition) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection = database.collection(collectionNameAgenda);

    const result = await collection.insertOne(exhibition);
    return { ...exhibition, _id: result.insertedId.toString() };
  } catch (error) {
    console.error(
      `Error inserting exhibition for location  ${exhibition.location}:`,
      error,
    );
    return null;
  }
}

export async function getLocationByDomain(domain) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection_locations = database.collection(collectionNameLocations);

    const location = await collection_locations.findOne({
      domain: { $eq: domain },
    });

    return location;
  } catch (error) {
    console.error(`Error fetching location for domain ${domain}:`, error);
    return null;
  }
}

export async function getInstitutionForLogin(domain) {
  const client = await clientPromise;

  const database = client.db(dbNameAgenda);
  const collection = database.collection(collectionNameLocations);

  const locations = await collection.find({ domain }).limit(2).toArray();

  if (locations.length !== 1) {
    return null;
  }

  const location = locations[0];

  if (location.confirmed !== true) {
    return null;
  }

  return location;
}

export async function updateInstitutionExhibition(
  exhibitionId,
  domain,
  fields,
) {
  const client = await clientPromise;

  const collection = client.db(dbNameAgenda).collection(collectionNameAgenda);

  const filter = {
    _id: exhibitionId,
    domain,
  };

  // Do not publish exhibitions awaiting review.
  if (fields.show === true) {
    filter.needs_review = { $ne: true };
  }

  return collection.updateOne(filter, { $set: fields });
}

export async function getLocationBySlug(slug) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection_locations = database.collection(collectionNameLocations);

    const location = await collection_locations.findOne({ domain_slug: slug });

    return location;
  } catch (error) {
    console.error(`Error fetching location for domain ${domain}:`, error);
    return null;
  }
}

export async function getLocationById(id) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection_locations = database.collection(collectionNameLocations);
    console.log("the ID", id);

    return await collection_locations.findOne({ _id: id });
  } catch (error) {
    console.error(`Error fetching location for domain ${domain}:`, error);
    return null;
  }
}

export async function getLocations({ onlyWithExhibitions = false } = {}) {
  const client = await clientPromise;
  try {
    const database = client.db(dbNameAgenda);
    const collection_locations = database.collection(collectionNameLocations);

    const query = {
      show: { $ne: false },
      ...(onlyWithExhibitions ? { hasExhibitions: true } : {}),
    };

    const locations = await collection_locations.find(query).toArray();

    return locations.map((loc) => ({
      _id: loc._id.toString(),
      domain: loc.domain,
      name: loc.location || loc.originalUrl,
      city: loc.city,
      domain_slug: loc.domain_slug,
      latitude: loc.coordinates?.latitude ?? null,
      longitude: loc.coordinates?.longitude ?? null,
      hasMultipleLocations: loc.hasMultipleLocations ?? false,
      venue_group: loc.venue_group ?? null,
    }));
  } catch (error) {
    console.error("Error fetching locations:", error);
    return [];
  }
}

export const getUniqueCities = async () => {
  const cities = await db.collection("locations").distinct("city").toArray;
  return cities;
};

// export async function getExhibitionsForCity(slug) {
//   const client = await clientPromise;
//   const db = client.db(dbNameAgenda);

//   const locations = await db
//     .collection(collectionNameLocations)
//     .find({ slug }, { projection: { _id: 1, domain: 1, city: 1 } })
//     .toArray();

//   if (!locations.length) return { locations: [], exhibitions: [] };

//   const domains = locations
//     .map((l) => l.domain)
//     .filter(
//       (d) =>
//         d && typeof d === "string" && d.includes(".") && !d.startsWith("http"),
//     );

//   if (!domains.length) return { locations, exhibitions: [] };

//   const todayISO = new Date().toISOString();

//   const exhibitions = await db
//     .collection(collectionNameAgenda)
//     .find({
//       domain: { $in: domains },
//       image_reference: { $exists: true, $ne: [] },
//       show: { $ne: false },

//       // EXHIBITION DATE LOGIC (your original rules)
//       $or: [
//         { date_end_st: { $gte: todayISO } }, // not past
//         { date_begin_st: { $lte: todayISO } }, // already started
//         { date_begin_st: null },
//       ],
//     })
//     .toArray();

//   // Deduplicate by _id
//   const deduped = Array.from(
//     new Map(exhibitions.map((ex) => [ex._id.toString(), ex])).values(),
//   );

//   return {
//     locations,
//     exhibitions: deduped,
//   };
// }

// function to remove events with a duration less than 5 days
const MIN_EXHIBITION_DURATION_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

function hasExhibitionDuration(exhibition) {
  if (!exhibition.date_begin_st || !exhibition.date_end_st) {
    return false;
  }

  const startDate = new Date(exhibition.date_begin_st);
  const endDate = new Date(exhibition.date_end_st);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return false;
  }

  if (endDate < startDate) {
    return false;
  }

  const durationMs = endDate.getTime() - startDate.getTime();

  return durationMs >= MIN_EXHIBITION_DURATION_DAYS * DAY_MS;
}

/**
 * @param {string} slug
 * @returns {Promise<{
 *   locations: any[],
 *   exhibitions: ExhibitionDoc[]
 * }>}
 */
export async function getExhibitionsForCity(slug) {
  const client = await clientPromise;
  const db = client.db(dbNameAgenda);

  const locations = await db
    .collection(collectionNameLocations)
    .find(
      { slug },
      {
        projection: {
          _id: 1,
          domain: 1,
          city: 1,
          venue_group: 1,
        },
      },
    )
    .toArray();

  if (!locations.length) {
    return {
      locations: [],
      exhibitions: [],
    };
  }

  const domains = locations
    .map((l) => l.domain)
    .filter(
      (d) =>
        d && typeof d === "string" && d.includes(".") && !d.startsWith("http"),
    );

  if (!domains.length) {
    return {
      locations,
      exhibitions: [],
    };
  }

  const cities = [
    ...new Set(locations.map((location) => location.city).filter(Boolean)),
  ];

  const venueGroupByDomain = new Map(
    locations
      .filter((location) => location.domain)
      .map((location) => [location.domain, location.venue_group]),
  );

  const todayISO = new Date().toISOString();

  const exhibitionsFromDb = await db
    .collection(collectionNameAgenda)
    .find({
      domain: { $in: domains },
      city: { $in: cities },
      image_reference: { $exists: true, $ne: [] },
      show: { $ne: false },

      $or: [
        { date_end_st: { $gte: todayISO } },
        { date_begin_st: { $lte: todayISO } },
        { date_begin_st: null },
      ],
    })
    .toArray();

  const exhibitions = exhibitionsFromDb.filter(hasExhibitionDuration);

  /** @type {ExhibitionDoc[]} */
  const deduped = Array.from(
    new Map(
      exhibitions.map((exhibition) => [
        exhibition._id.toString(),
        {
          ...exhibition,
          venue_group: venueGroupByDomain.get(exhibition.domain) ?? null,
        },
      ]),
    ).values(),
  );

  return {
    locations,
    exhibitions: deduped,
  };
}

export async function getLocations_by_city(slug) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection_locations = database.collection(collectionNameLocations);

    // Query to fetch locations where the city matches and project only _id, domain, and city fields
    const locationsCursor = collection_locations.find(
      { slug: slug },
      { projection: { _id: 1, domain: 1, city: 1, slug: 1 } }, // Project only the fields you need
    );

    // Convert cursor to array
    const locations = await locationsCursor.toArray();

    return locations;
  } catch (error) {
    console.error("Error fetching locations by city:", error);
    return [];
  }
}

export async function getCities({ onlyWithExhibitions = false } = {}) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection_cities = database.collection(collectionCities);

    const query = onlyWithExhibitions ? { hasExhibitions: true } : {};

    const citiesCursor = collection_cities.find(query, {
      projection: { city: 1, _id: 1, alternatives: 1, slug: 1 },
    });

    // Convert the cursor to an array of cities
    const cities = await citiesCursor.toArray();

    // Extract the `city` field from each document and sort alphabetically
    const cityList = cities
      .map((doc) => ({
        id: doc._id.toString(), // Use the MongoDB `_id` field as the id
        city: doc.city,
        alternatives: doc.alternatives,
        slug: doc.slug,
      }))
      .sort((a, b) => a.city.localeCompare(b.city));

    return cityList; // Return the array of cities
  } catch (error) {
    console.error("Error fetching cities:", error);
    return [];
  }
}

export async function getCityBySlugOrAlternative(inputSlug) {
  try {
    const cities = await getCities({ onlyWithExhibitions: true });
    const normalized = inputSlug?.toLowerCase?.().trim();

    if (!normalized) return null;

    return (
      cities.find((doc) => {
        const slug = doc.slug?.toLowerCase?.();
        const city = doc.city?.toLowerCase?.();
        const alternatives = (doc.alternatives || []).map((alt) =>
          alt.toLowerCase(),
        );

        return (
          slug === normalized ||
          city === normalized ||
          alternatives.includes(normalized)
        );
      }) || null
    );
  } catch (error) {
    console.error("Error fetching city by slug or alternative:", error);
    return null;
  }
}

function escapeRegExp2(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getExhibitionsForMappedCity(cityRecord) {
  try {
    const client = await clientPromise;
    const db = client.db(dbNameAgenda);

    const names = Array.from(
      new Set(
        [cityRecord.slug, cityRecord.city, ...(cityRecord.alternatives || [])]
          .filter(Boolean)
          .map((value) => value.trim()),
      ),
    );

    const locationCityMatchers = names.map((name) => ({
      city: { $regex: `^${escapeRegExp2(name)}$`, $options: "i" },
    }));

    const locations = await db
      .collection(collectionNameLocations)
      .find(
        {
          $or: [
            {
              slug: {
                $regex: `^${escapeRegExp2(cityRecord.slug)}$`,
                $options: "i",
              },
            },
            ...locationCityMatchers,
          ],
        },
        {
          projection: { _id: 1, domain: 1, city: 1, slug: 1 },
        },
      )
      .toArray();

    const domains = Array.from(
      new Set(
        locations
          .map((location) => location.domain)
          .filter(
            (domain) =>
              domain &&
              typeof domain === "string" &&
              domain.includes(".") &&
              !domain.startsWith("http"),
          ),
      ),
    );

    const exhibitionCityMatchers = names.map((name) => ({
      city: { $regex: `^${escapeRegExp2(name)}$`, $options: "i" },
    }));

    const exhibitionQuery = {
      $or: [
        ...(domains.length ? [{ domain: { $in: domains } }] : []),
        ...exhibitionCityMatchers,
      ],
    };

    const withImageQuery = {
      image_reference: { $exists: true, $type: "array" },
      "image_reference.0": { $exists: true, $nin: ["", null] },
    };

    const exhibitionsByDomain = domains.length
      ? await db
          .collection(collectionNameAgenda)
          .find({
            domain: { $in: domains },
            show: { $ne: false },
            ...withImageQuery,
          })
          .toArray()
      : [];

    const exhibitionsByCity = await db
      .collection(collectionNameAgenda)
      .find({
        $or: names.map((name) => ({
          city: { $regex: `^${escapeRegExp(name)}$`, $options: "i" },
          show: { $ne: false },
        })),
        ...withImageQuery,
      })
      .toArray();

    const merged = [...exhibitionsByDomain, ...exhibitionsByCity];

    const seen = new Set();
    const dedupedExhibitions = merged.filter((item) => {
      const id =
        typeof item._id === "string" ? item._id : item._id?.toString?.() || "";

      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    return { locations, exhibitions: dedupedExhibitions };
  } catch (error) {
    console.error("Error in getExhibitionsForMappedCity:", error);
    return { locations: [], exhibitions: [] };
  }
}

export async function createUser(email, locationId) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameUsers);
    const users = database.collection(collectionNameUsers);

    const newUser = {
      email,
      locationId,
      createdAt: new Date(),
      role: "user",
      verified: "false",
    };

    const result = await users.insertOne(newUser);
    if (result.insertedId) {
      return {
        _id: result.insertedId,
        ...newUser,
      };
    }

    return null;
  } catch (error) {
    console.error(`Error finding user with email ${email}:`, error);
    return null;
  }
}

export async function getOrCreateInstitutionUser(email, locationId) {
  const client = await clientPromise;

  const users = client.db(dbNameUsers).collection(collectionNameUsers);

  return users.findOneAndUpdate(
    { email },
    {
      $setOnInsert: {
        email,
        locationId,
        createdAt: new Date(),
        role: "user",
        verified: true,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      includeResultMetadata: false,
    },
  );
}

export async function findUser(email) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameUsers);
    const users = database.collection(collectionNameUsers);

    const user = await users.findOne({ email });

    return user;
  } catch (error) {
    console.error(`Error finding user with email ${email}:`, error);
    return null;
  }
}

export async function createLocation(institutionData) {
  const client = await clientPromise;
  const database = client.db(dbNameAgenda);
  const collection = database.collection(collectionNameLocations);

  const newLocation = {
    ...institutionData,
    show: false,
    confirmed: false,
    createdAt: new Date(),
  };

  const result = await collection.insertOne(newLocation);
  return result.insertedId;
}

export async function updateUserField(email, field, value) {
  const client = await clientPromise;

  const database = client.db(dbNameUsers);
  const users = database.collection(collectionNameUsers);

  return users.updateOne({ email }, { $set: { [field]: value } });
}

export async function updateLocationField(locationId, field, value) {
  const client = await clientPromise;

  const database = client.db(dbNameAgenda);
  const collection = database.collection(collectionNameLocations);

  return collection.updateOne(
    { _id: new ObjectId(locationId) },
    { $set: { [field]: value } },
  );
}

export async function saveLoginCode(email, code, expires) {
  const client = await clientPromise;

  const database = client.db(dbNameUsers);
  const loginCodes = database.collection(collectionNameLoginCodes);

  await loginCodes.updateOne(
    { email },
    { $set: { code, expires } },
    { upsert: true },
  );
}

export async function checkLoginCode(email, code) {
  const client = await clientPromise;

  const database = client.db(dbNameUsers);
  const loginCodes = database.collection(collectionNameLoginCodes);

  const codeHash = hashCode(email, code);

  const result = await loginCodes.deleteOne({
    email,
    code: codeHash,
    expires: { $gt: new Date() },
  });

  if (result.deletedCount !== 1) {
    return {
      valid: false,
      reason: "Invalid or expired login code.",
    };
  }

  return { valid: true };
}

export async function createAuthLog(log) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameUsers);
    const authLogs = database.collection(collectionNameAuthLogs);

    await authLogs.insertOne(log);
  } catch (error) {
    console.error("Error inserting auth log:", error);
    return { valid: false, reason: "Internal error." };
  }
}

async function getSessionsCollection() {
  const client = await clientPromise;

  return client.db(dbNameUsers).collection("auth_sessions");
}

export async function saveAuthSession(tokenHash, email, expiresAt) {
  const sessions = await getSessionsCollection();

  await sessions.insertOne({
    _id: tokenHash,
    email,
    createdAt: new Date(),
    expiresAt,
  });
}

export async function incrementAuthRateLimit(id, expiresAt) {
  const client = await clientPromise;

  const collection = client.db(dbNameUsers).collection("auth_rate_limits");

  const update = {
    $inc: { count: 1 },
    $setOnInsert: { expiresAt },
  };

  let record;

  try {
    record = await collection.findOneAndUpdate({ _id: id }, update, {
      upsert: true,
      returnDocument: "after",
    });
  } catch (error) {
    // Handle concurrent creation of the same counter.
    if (error?.code !== 11000) {
      throw error;
    }

    record = await collection.findOneAndUpdate({ _id: id }, update, {
      upsert: false,
      returnDocument: "after",
    });
  }

  if (!record || !Number.isSafeInteger(record.count)) {
    throw new Error("Rate limit counter unavailable");
  }

  return record.count;
}

export async function findAuthSession(tokenHash) {
  const sessions = await getSessionsCollection();

  return sessions.findOne({
    _id: tokenHash,
    expiresAt: { $gt: new Date() },
  });
}

export async function deleteAuthSession(tokenHash) {
  const sessions = await getSessionsCollection();

  await sessions.deleteOne({
    _id: tokenHash,
  });
}

export async function updateImageReference(exhibitionId, imageUrl) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection = database.collection(collectionNameAgenda);

    const objectId = ObjectId.createFromHexString(exhibitionId);

    const result = await collection.updateOne(
      { _id: objectId },
      { $push: { image_reference: imageUrl } },
    );

    console.log("MongoDB update result:", result);
    return result;
  } catch (error) {
    console.error("Error updating MongoDB:", error);
    throw error;
  }
}

export async function deleteImageReference(exhibitionId, imagePath) {
  try {
    const client = await clientPromise;

    const database = client.db(dbNameAgenda);
    const collection = database.collection(collectionNameAgenda);

    // Convert exhibitionId to ObjectId before querying MongoDB
    const objectId = ObjectId.createFromHexString(exhibitionId);

    // Remove the image path from the `image_reference` array
    const result = await collection.updateOne(
      { _id: objectId },
      { $pull: { image_reference: imagePath } },
    );

    // Log the result of the operation
    console.log("MongoDB update result:", result);

    if (result.modifiedCount === 0) {
      console.log("Adding a question mark after the extension.");

      const cleanImagePath = addQuestionMarkIfNeeded(imagePath);

      console.log("from mongo function", cleanImagePath);

      const result = await collection.updateOne(
        { _id: objectId },
        { $pull: { image_reference: cleanImagePath } },
      );

      // Log the result of the operation
      console.log("MongoDB update result:", result);

      if (result.matchedCount === 0) {
        console.error("No document found with the given exhibitionId.");
      }
    }

    return result;
  } catch (error) {
    console.error("Error removing image reference from MongoDB:", error);
    throw error;
  }
}

// export async function getLocations() {
//   const client = new MongoClient(uri);
//   try {
//     await client.connect();
//     const database = client.db(dbNameAgenda);
//     const collection_agenda = database.collection(collectionNameAgenda);
//     const collection_locations = database.collection(collectionNameLocations);

//     const locations = await collection_agenda
//       .aggregate([
//         {
//           $match: { url: { $ne: null } }, // Ensure URL exists
//         },
//         {
//           $project: {
//             originalUrl: "$url",
//             cleanDomain: {
//               $replaceAll: {
//                 input: {
//                   $replaceAll: {
//                     input: { $replaceAll: { input: "$url", find: "https://", replacement: "" } },
//                     find: "http://",
//                     replacement: "",
//                   },
//                 },
//                 find: "www.",
//                 replacement: "",
//               },
//             },
//             name: "$location",
//           },
//         },
//         {
//           $lookup: {
//             from: collectionNameLocations, // Join with locations collection
//             localField: "cleanDomain",
//             foreignField: "domain", // Assuming "domain" is the field in locations
//             as: "locationData",
//           },
//         },
//         {
//           $unwind: { path: "$locationData", preserveNullAndEmptyArrays: true },
//         },
//         {
//           $match: {
//             $or: [{ "locationData.show": { $ne: false } }, { locationData: { $exists: false } }],
//           },
//         },
//         {
//           $group: {
//             _id: "$cleanDomain", // Group by cleaned domain
//             name: { $first: "$name" }, // Pick the first location name
//             originalUrl: { $first: "$originalUrl" }, // Keep an example of original URL
//           },
//         },
//         {
//           $sort: { name: 1 }, // Sort alphabetically
//         },
//       ])
//       .toArray();

//     return locations.map(loc => ({
//       domain: loc._id, // Already cleaned
//       name: loc.name || loc.originalUrl, // Use original URL if name is missing
//     }));
//   } catch (error) {
//     console.error("Error fetching locations:", error);
//     return [];
//   } finally {
//     await client.close();
//   }
// }
