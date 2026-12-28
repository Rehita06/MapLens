import { getIcon } from "./places.js";

const L = window.L;
const INDIA = [[22.5, 79], 4];
let map = null;
let layer = null;
let onSelect = () => {};
const markers = new Map();

export function initMap(element, selectPlace) {
  if (!L) {
    element.textContent = "The map could not be loaded. Search results still work.";
    return;
  }
  onSelect = selectPlace;
  map = L.map(element, { scrollWheelZoom: false }).setView(...INDIA);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  layer = L.layerGroup().addTo(map);
}

function icon(place, selected) {
  const size = selected ? 38 : 30;
  return L.divIcon({ className: `pin-icon${selected ? " selected" : ""}`, html: getIcon(place), iconSize: [size, size] });
}

export function showPlaces(places) {
  if (!map) return;
  layer.clearLayers();
  markers.clear();
  for (const place of places) {
    const marker = L.marker([place.lat, place.lon], { icon: icon(place, false), title: place.name, alt: place.name });
    marker.on("click", () => onSelect(place));
    markers.set(place.id, { marker, place });
    layer.addLayer(marker);
  }
  if (places.length) map.fitBounds(places.map(p => [p.lat, p.lon]), { padding: [40, 40], maxZoom: 15 });
}

export function highlightPlace(id, move) {
  if (!map) return;
  for (const [key, { marker, place }] of markers) {
    marker.setIcon(icon(place, key === id));
    marker.setZIndexOffset(key === id ? 1000 : 0);
  }
  const chosen = markers.get(id)?.place;
  if (chosen && move) map.setView([chosen.lat, chosen.lon], Math.max(map.getZoom(), 14));
}
