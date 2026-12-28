import { fromNominatim, fromOverpass, hasLocation, overpassTypes } from "./places.js";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
export const NEARBY_METRES = 1500;

async function getJson(url, options) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(25000) });
  } catch (error) {
    throw new Error(error.name === "TimeoutError"
      ? "The map service took too long to answer. Please try again."
      : "Could not reach the map service. Check your internet connection and try again.");
  }
  if (response.status === 429 || response.status === 504) {
    throw new Error("The map service is busy. Please wait a moment and try again.");
  }
  if (!response.ok) throw new Error(`The map service returned an error (${response.status}). Please try again later.`);
  try {
    return await response.json();
  } catch {
    throw new Error("The map service returned an unexpected response.");
  }
}

export async function searchPlaces(query) {
  const params = new URLSearchParams({
    q: query, format: "jsonv2", addressdetails: "1", namedetails: "1", extratags: "1", limit: "12"
  });
  const data = await getJson(`${NOMINATIM_URL}?${params}`);
  if (!Array.isArray(data)) throw new Error("The map service returned an unexpected response.");
  return data.map(fromNominatim).filter(hasLocation);
}

export function nearbyQuery(category, { lat, lon }) {
  const types = `^(${overpassTypes(category).join("|")})$`;
  const area = `(around:${NEARBY_METRES},${lat},${lon})`;
  const parts = ["amenity", "healthcare", "leisure", "shop", "tourism", "natural", "landuse"]
    .map(key => `nwr["name"]["${key}"~"${types}"]${area};`).join("");
  return `[out:json][timeout:20];(${parts});out center 40;`;
}

export async function searchNearby(category, origin) {
  const data = await getJson(OVERPASS_URL, {
    method: "POST",
    body: new URLSearchParams({ data: nearbyQuery(category, origin) })
  });
  if (!Array.isArray(data?.elements)) throw new Error("The map service returned an unexpected response.");
  // Overpass reports its own timeout inside a successful reply.
  if (!data.elements.length && data.remark) throw new Error("The map service is busy. Please wait a moment and try again.");
  return data.elements.map(fromOverpass).filter(hasLocation);
}
