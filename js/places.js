// Turns records from Nominatim and Overpass into one place format, and decides
// each place's category and which checklist applies to it.

const TYPES = {
  food: ["restaurant", "cafe", "fast_food", "food_court", "bar", "pub", "ice_cream", "bakery", "biergarten"],
  health: ["hospital", "clinic", "doctors", "doctor", "dentist", "pharmacy", "veterinary"],
  education: ["school", "college", "university", "kindergarten", "library"],
  outdoors: ["park", "garden", "playground", "nature_reserve", "forest", "wood", "beach", "viewpoint", "pitch", "sports_centre", "recreation_ground"]
};

const ICONS = { food: "🍽️", health: "✚", education: "🎓", outdoors: "🌳", all: "📍" };
const MAIN_TAGS = ["amenity", "healthcare", "leisure", "shop", "tourism", "natural", "landuse"];

export const overpassTypes = category => TYPES[category] || [];

export function getCategory(place) {
  // Compare whole values: "bar" must not match "barrier", nor "park" "parking".
  const match = Object.entries(TYPES).find(([, types]) => types.includes(place.type));
  if (match) return match[0];
  return place.category === "healthcare" ? "health" : "all";
}

export const getIcon = place => ICONS[getCategory(place)];
export const describeType = place => `${place.category} · ${place.type}`.replaceAll("_", " ");

export function fromNominatim(item) {
  const address = item.address || {};
  return {
    id: `${item.osm_type || "place"}-${item.osm_id || item.place_id}`,
    osmType: item.osm_type,
    osmId: item.osm_id,
    name: item.name || item.namedetails?.name || "Unnamed place",
    hasName: Boolean(item.name || item.namedetails?.name),
    address: item.display_name || "Address not available",
    street: [address.house_number, address.road || address.pedestrian].filter(Boolean).join(" "),
    lat: Number(item.lat),
    lon: Number(item.lon),
    category: item.category || "place",
    type: item.type || "unknown",
    tags: item.extratags || {}
  };
}

export function fromOverpass(element) {
  const tags = element.tags || {};
  const category = MAIN_TAGS.find(key => tags[key]) || "place";
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  return {
    id: `${element.type}-${element.id}`,
    osmType: element.type,
    osmId: element.id,
    name: tags.name || "Unnamed place",
    hasName: Boolean(tags.name),
    address: tags["addr:full"] || [street, tags["addr:suburb"], tags["addr:city"]].filter(Boolean).join(", ") || "Address not recorded",
    street: street || tags["addr:full"] || "",
    lat: element.lat ?? element.center?.lat,
    lon: element.lon ?? element.center?.lon,
    category,
    type: tags[category] || "unknown",
    tags
  };
}

export const hasLocation = place => Number.isFinite(place.lat) && Number.isFinite(place.lon);

export function getCompleteness(place) {
  const { tags } = place;
  const name = ["Name", place.hasName ? place.name : ""];
  const website = ["Website", tags.website || tags["contact:website"]];

  // A city or region has no opening hours, so it gets its own checklist.
  const isArea = ["place", "boundary"].includes(place.category);
  const fields = isArea
    ? [name, ["Population", tags.population], website, ["Wikipedia", tags.wikipedia], ["Wikidata", tags.wikidata]]
    : [
        name,
        ["Street address", place.street],
        ["Phone", tags.phone || tags["contact:phone"]],
        website,
        ["Opening hours", tags.opening_hours],
        ["Wheelchair access", tags.wheelchair]
      ];
  if (getCategory(place) === "food") fields.push(["Cuisine", tags.cuisine]);

  const recorded = ([, value]) => String(value ?? "").trim() !== "";
  const available = fields.filter(recorded).map(([label, value]) => ({ label, value: String(value) }));
  const missing = fields.filter(field => !recorded(field)).map(([label]) => ({ label }));
  return { available, missing, total: fields.length, percentage: Math.round((available.length / fields.length) * 100) };
}
