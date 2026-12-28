import { searchNearby, searchPlaces } from "./api.js";
import { describeType, getCategory, getCompleteness, getIcon } from "./places.js";
import { highlightPlace, initMap, showPlaces } from "./map.js";
import { deleteReport, getReports, saveReport } from "./reports.js";

const $ = id => document.getElementById(id);
const CATEGORY_NAMES = { food: "food places", health: "health services", education: "education places", outdoors: "outdoor places" };

const state = { places: [], selectedId: null, category: "all", origin: null, busy: false, request: 0 };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const visiblePlaces = () => state.places.filter(p => state.category === "all" || getCategory(p) === state.category);

function showStatus(message = "", type = "") {
  $("status").textContent = message;
  $("status").className = `status ${type}`.trim();
  $("status").hidden = !message;
}

function setBusy(busy) {
  state.busy = busy;
  $("loading").hidden = !busy;
  $("searchButton").disabled = busy;
  $("searchButton").textContent = busy ? "Searching…" : "Search places →";
  $("nearbyButton").disabled = busy;
}

function resultButton(place) {
  const selected = place.id === state.selectedId;
  const button = element("button", `result${selected ? " selected" : ""}`);
  button.type = "button";
  button.dataset.id = place.id;
  button.setAttribute("aria-pressed", String(selected));
  const copy = element("span", "rcopy");
  copy.append(
    element("b", "", place.name),
    element("p", "", place.address),
    element("span", "tag", describeType(place)),
    element("span", "tag", `${getCompleteness(place).percentage}% checklist recorded`)
  );
  button.append(element("span", "ricon", getIcon(place)), copy, element("span", "arrow", "→"));
  button.addEventListener("click", () => selectPlace(place, true));
  return button;
}

function renderResults() {
  const visible = visiblePlaces();
  $("results").replaceChildren(...visible.map(resultButton));
  $("resultsCount").textContent = state.places.length ? `Showing ${visible.length} of ${state.places.length}` : "No places loaded yet";
  $("resultsBadge").textContent = `${visible.length} ${visible.length === 1 ? "place" : "places"}`;
  $("noResults").hidden = !state.places.length || visible.length > 0;
  $("empty").hidden = state.busy || state.places.length > 0;

  $("nearby").hidden = !state.origin || state.category === "all";
  if (state.origin) $("nearbyText").textContent = `Look for ${CATEGORY_NAMES[state.category] || "places"} within 1.5 km of ${state.origin.name}.`;
}

function renderChips(container, fields, missing) {
  const chips = fields.map(f => element("span", `chip${missing ? " missing" : ""}`, missing ? f.label : `${f.label}: ${f.value}`));
  container.replaceChildren(...(chips.length ? chips : [element("span", "muted", missing ? "Nothing missing from this checklist." : "No details recorded.")]));
}

function selectPlace(place, fromUser = false) {
  state.selectedId = place?.id ?? null;
  $("placeholder").hidden = Boolean(place);
  $("details").hidden = !place;
  for (const button of $("results").children) {
    const on = button.dataset.id === state.selectedId;
    button.classList.toggle("selected", on);
    button.setAttribute("aria-pressed", String(on));
  }
  highlightPlace(state.selectedId, fromUser);
  if (!place) return;

  const { available, missing, total, percentage } = getCompleteness(place);
  $("placeName").textContent = place.name;
  $("placeAddress").textContent = place.address;
  $("placeCategory").textContent = describeType(place);
  $("score").textContent = `${percentage}%`;
  $("bar").style.width = `${percentage}%`;
  $("progress").setAttribute("aria-valuenow", String(percentage));
  $("scoreSummary").textContent = `${available.length} of ${total} checklist details are recorded.`;
  renderChips($("available"), available, false);
  renderChips($("missing"), missing, true);
  $("osmLink").href = ["node", "way", "relation"].includes(place.osmType)
    ? `https://www.openstreetmap.org/${place.osmType}/${encodeURIComponent(place.osmId)}`
    : "https://www.openstreetmap.org/";
}

function refresh() {
  const visible = visiblePlaces();
  renderResults();
  showPlaces(visible);
  selectPlace(visible.find(p => p.id === state.selectedId) || visible[0] || null);
}

// Runs a search. The previous results stay on screen if it fails.
async function run(search, emptyMessage, afterwards = () => {}) {
  const request = ++state.request;
  showStatus();
  setBusy(true);
  $("empty").hidden = true;
  try {
    const places = await search();
    if (request !== state.request) return;
    if (!places.length) {
      showStatus(emptyMessage);
      return;
    }
    state.places = places;
    state.selectedId = null;
    afterwards(places);
    refresh();
  } catch (error) {
    if (request === state.request) showStatus(error.message, "error");
  } finally {
    if (request === state.request) {
      setBusy(false);
      renderResults();
    }
  }
}

function setCategory(category) {
  state.category = category;
  for (const button of document.querySelectorAll("[data-category]")) {
    const on = button.dataset.category === category;
    button.classList.toggle("active", on);
    button.setAttribute("aria-pressed", String(on));
  }
}

$("searchForm").addEventListener("submit", event => {
  event.preventDefault();
  if (state.busy) return;
  const query = $("searchInput").value.trim();
  if (query.length < 2) return showStatus("Please enter at least 2 characters.", "error");
  run(() => searchPlaces(query), "No places found. Try a city, landmark or a more specific search.", places => {
    state.origin = places[0];
    // Start from every result; the visitor can then narrow it down.
    setCategory("all");
  });
});

$("nearbyButton").addEventListener("click", () => {
  const { category, origin } = state;
  run(() => searchNearby(category, origin), `No named ${CATEGORY_NAMES[category]} are recorded within 1.5 km of ${origin.name}.`);
});

for (const button of document.querySelectorAll("[data-category]")) {
  button.addEventListener("click", () => {
    setCategory(button.dataset.category);
    refresh();
  });
}

$("reportButton").addEventListener("click", () => {
  $("reportPlace").value = $("placeName").textContent;
  $("reportSection").scrollIntoView();
  $("reportType").focus({ preventScroll: true });
});

function showFeedback(message, isError) {
  $("feedback").textContent = message;
  $("feedback").className = `feedback${isError ? " error" : ""}`;
  $("feedback").hidden = false;
}

function renderReports() {
  const reports = getReports();
  if (!reports.length) return $("savedReports").replaceChildren();
  const list = element("ul");
  reports.forEach((report, index) => {
    const item = element("li");
    const remove = element("button", "", "Delete");
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete suggestion for ${report.place}`);
    remove.addEventListener("click", () => {
      try { deleteReport(index); renderReports(); } catch (error) { showFeedback(error.message, true); }
    });
    item.append(element("span", "", `${report.place} (${report.type}): ${report.description}`), remove);
    list.append(item);
  });
  $("savedReports").replaceChildren(element("b", "", "Your saved suggestions"), list);
}

$("reportForm").addEventListener("submit", event => {
  event.preventDefault();
  try {
    const report = saveReport({ place: $("reportPlace").value, type: $("reportType").value, description: $("reportDescription").value });
    event.currentTarget.reset();
    renderReports();
    showFeedback(`Suggestion for “${report.place}” saved in this browser.`, false);
  } catch (error) {
    showFeedback(error.message, true);
  }
});

$("year").textContent = new Date().getFullYear();
initMap($("map"), place => selectPlace(place, true));
renderReports();
