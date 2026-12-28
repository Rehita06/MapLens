import test from "node:test";
import assert from "node:assert/strict";
import { fromNominatim, fromOverpass, getCategory, getCompleteness } from "../js/places.js";
import { nearbyQuery } from "../js/api.js";

const place = (category, type, tags = {}) =>
  fromNominatim({ osm_type: "node", osm_id: 1, name: "X", lat: "1", lon: "2", category, type, extratags: tags });

test("categories compare whole values", () => {
  assert.equal(getCategory(place("amenity", "cafe")), "food");
  assert.equal(getCategory(place("amenity", "parking")), "all");
  assert.equal(getCategory(place("barrier", "gate")), "all");
  assert.equal(getCategory(place("amenity", "public_building")), "all");
  assert.equal(getCategory(place("healthcare", "laboratory")), "health");
});

test("cuisine only counts for food places", () => {
  const labels = p => getCompleteness(p).missing.map(f => f.label);
  assert.ok(labels(place("amenity", "cafe")).includes("Cuisine"));
  assert.ok(!labels(place("amenity", "school")).includes("Cuisine"));
});

test("cities are not marked down for missing opening hours", () => {
  const { missing } = getCompleteness(place("boundary", "administrative", { population: "100" }));
  assert.ok(!missing.some(f => f.label === "Opening hours"));
});

test("records with no address or tags are handled", () => {
  const p = fromNominatim({ place_id: 5, lat: "1", lon: "2", extratags: null });
  assert.equal(p.name, "Unnamed place");
  assert.equal(getCompleteness(p).percentage, 0);
});

test("Overpass areas use their centre point", () => {
  const p = fromOverpass({ type: "way", id: 9, center: { lat: 3, lon: 4 }, tags: { name: "Park", leisure: "park" } });
  assert.deepEqual([p.lat, p.lon, getCategory(p)], [3, 4, "outdoors"]);
});

test("the nearby query contains the types and position", () => {
  const q = nearbyQuery("food", { lat: 12.9, lon: 77.5 });
  assert.match(q, /around:1500,12\.9,77\.5/);
  assert.match(q, /\^\(restaurant\|cafe/);
});
