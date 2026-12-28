const STORAGE_KEY = "maplens-reports";

export function getReports() {
  try {
    const reports = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(reports) ? reports : [];
  } catch {
    return [];
  }
}

function store(reports) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch {
    throw new Error("Could not save. Your browser may have local storage disabled.");
  }
}

export function saveReport({ place, type, description }) {
  const report = { place: place.trim(), type, description: description.trim(), createdAt: new Date().toISOString() };
  if (report.place.length < 2) throw new Error("Enter a place name with at least 2 characters.");
  if (!report.type) throw new Error("Choose a suggestion type.");
  if (report.description.length < 10) throw new Error("Describe your suggestion in at least 10 characters.");
  store([...getReports(), report]);
  return report;
}

export function deleteReport(index) {
  store(getReports().filter((_, i) => i !== index));
}
