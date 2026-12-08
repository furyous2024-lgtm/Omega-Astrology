import assert from "node:assert/strict";

globalThis.document = {
  addEventListener() {},
  getElementById() { return null; },
  querySelector() { return null; },
};
globalThis.window = {};

const {
  prepareSwissRequest,
  requestSwissChart,
  requestSwissReturnDate,
} = await import("./js/localSwiss.js");
const fields = {
  location: { value: "-23.5505, -46.6333" },
  lat: { value: "-23.5505", dataset: { manual: "true" } },
  long: { value: "-46.6333", dataset: { manual: "true" } },
  utcOffset: { value: "-3.5" },
  autoUtc: { checked: false },
  useCoordinates: { checked: false },
};
const preview = { textContent: "" };
const locationFields = {
  querySelector(selector) {
    return selector === ".utc-offset-preview" ? preview : null;
  },
};
const form = {
  querySelector(selector) {
    if (selector === ".local-chart-location-fields") return locationFields;
    const name = selector.match(/\[name="([^"]+)"\]/)?.[1];
    return fields[name] || null;
  },
};

const request = await prepareSwissRequest({
  location: fields.location.value,
  lat: -23.5505,
  long: -46.6333,
  utcOffset: -4,
  utcMode: "manual",
}, form);

assert.equal(request.utcOffset, -3.5);
assert.equal(request.utcMode, "manual");
assert.equal("timezone" in request, false);

fields.autoUtc.checked = true;
const automaticRequest = await prepareSwissRequest({
  location: fields.location.value,
  lat: -23.5505,
  long: -46.6333,
  utcOffset: -4,
  utcMode: "manual",
  timezone: "America/New_York",
}, form);
assert.equal(automaticRequest.utcMode, "auto");
assert.equal("timezone" in automaticRequest, false);
globalThis.fetch = async () => ({
  ok: true,
  status: 200,
  async text() {
    return JSON.stringify({
      success: true,
      utcOffset: -4,
      timezone: "America/New_York",
    });
  },
});
const returnDate = await requestSwissReturnDate({
  year: 2021,
  month: 7,
  day: 15,
  hour: 12,
  minute: 0,
  lat: 40.7128,
  long: -74.006,
  location: fields.location.value,
}, form);
assert.equal(returnDate.utcOffset, -4);
assert.equal(
  preview.textContent,
  "UTC automatic: UTC−04:00 (America/New_York)",
);
fields.autoUtc.checked = false;

globalThis.fetch = (_url, options = {}) =>
  new Promise((_resolve, reject) => {
    options.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    }, { once: true });
  });
const cityLookupStarted = Date.now();
const coordinatesAfterCityTimeout = await Promise.race([
  prepareSwissRequest({
    location: fields.location.value,
    lat: -23.5505,
    long: -46.6333,
    utcOffset: -3.5,
    utcMode: "manual",
  }, form),
  new Promise((_resolve, reject) =>
    setTimeout(() => reject(new Error("City lookup did not time out.")), 7000),
  ),
]);
assert.equal(coordinatesAfterCityTimeout.lat, -23.5505);
assert.ok(Date.now() - cityLookupStarted < 7000);

const chartObjects = [
  "Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn",
  "Uranus", "Neptune", "Pluto", "Chiron", "Ceres", "Pallas", "Juno",
  "Vesta", "North Node", "South Node", "Lilith", "Priapus",
  "Ascendant Symbol", "Midheaven", "Descendant", "Imum Coeli", "Vertex",
  "Anti-Vertex", "Part of Fortune", "Part of Spirit", "Galactic Center",
];
const swissResponse = {
  success: true,
  julianDay: 2451545,
  ayanamsa: 0,
  ayanamsaValues: { Lahiri: 24 },
  positions: Object.fromEntries(
    chartObjects.map((name, index) => [
      name,
      { position: index * 10, speed: 0, eclipticLatitude: 0 },
    ]),
  ),
  houseCusps: Array.from({ length: 12 }, (_, index) => ({
    house: index + 1,
    position: index * 30,
  })),
  fixedStars: [],
  utcOffset: -3.5,
  utcMode: "manual",
};
let swissRequestCount = 0;
let submittedSwissPayload;
globalThis.fetch = async (url, options = {}) => {
  if (url === "/data/cities.json") {
    return {
      ok: true,
      status: 200,
      async json() {
        return [{
          name: "Test City",
          region: "Test Region",
          country: "Testland",
          lat: 12.5,
          lon: 45.25,
        }];
      },
    };
  }
  if (String(url).includes("/api/swiss-ephemeris")) {
    swissRequestCount += 1;
    submittedSwissPayload = JSON.parse(options.body);
    await new Promise((resolve) => setTimeout(resolve, 25));
    return {
      ok: true,
      status: 200,
      async text() { return JSON.stringify(swissResponse); },
    };
  }
  throw new Error(`Unexpected request: ${url}`);
};
fields.location.value = "Test City, Test Region, Testland";
fields.lat.value = "91";
fields.long.value = "181";
fields.lat.dataset.manual = "true";
fields.long.dataset.manual = "true";
fields.useCoordinates.checked = true;
const cityRequest = await prepareSwissRequest({
  location: fields.location.value,
  lat: 91,
  long: 181,
  utcOffset: -3.5,
  utcMode: "manual",
}, form);
assert.equal(cityRequest.location, "Test City, Test Region, Testland");
assert.equal(cityRequest.lat, 12.5);
assert.equal(cityRequest.long, 45.25);
fields.location.value = "-23.5505, -46.6333";
fields.lat.value = "-23.5505";
fields.long.value = "-46.6333";
fields.lat.dataset.manual = "true";
fields.long.dataset.manual = "true";
fields.useCoordinates.checked = false;
const chartRequest = {
  name: "Shared request test",
  day: 1,
  month: "January",
  year: 2000,
  hour: 12,
  minute: 0,
  second: 37,
  location: fields.location.value,
  lat: -23.5505,
  long: -46.6333,
  utcOffset: -3.5,
  utcMode: "manual",
  selectedCoordinateSystem: "Geocentric",
};
const [natalChart, compositeBlankChart] = await Promise.all([
  requestSwissChart({ ...chartRequest, form: "natal" }, form),
  requestSwissChart({ ...chartRequest, form: "compositeBlank" }, form),
]);
assert.equal(swissRequestCount, 1);
assert.equal(submittedSwissPayload.second, 37);
assert.equal(natalChart.length, compositeBlankChart.length);
assert.equal(natalChart[0].second, 37);
assert.equal(natalChart[0].lahiriAyanamsa, 24);

const savedDocuments = [];
const birthCharts = {
  async get() {
    return {
      docs: savedDocuments.map((data, index) => ({
        id: String(index),
        data: () => data,
      })),
    };
  },
  doc() {
    return { async set(data) { savedDocuments.push(data); } };
  },
};
const db = {
  collection() {
    return {
      doc() {
        return { collection() { return birthCharts; } };
      },
    };
  },
};
function firestore() { return db; }
firestore.FieldValue = { serverTimestamp: () => "timestamp" };
window.firebase = {
  apps: [{}],
  auth: () => ({ currentUser: { uid: "test-user" } }),
  firestore,
};
await import("./js/firebase-birth-charts.js");

await window.TrueSkyFirebaseCharts.save({
  name: "Manual UTC test",
  year: 2000,
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  second: 37,
  lat: -23.5505,
  long: -46.6333,
  utc: request.utcOffset,
  utcMode: "manual",
  location: request.location,
});

assert.equal(savedDocuments.length, 1);
assert.equal(savedDocuments[0].utc, -3.5);
assert.equal(savedDocuments[0].utcMode, "manual");
assert.equal(savedDocuments[0].second, 37);
assert.equal("timezone" in savedDocuments[0], false);

await window.TrueSkyFirebaseCharts.save({
  name: "Manual UTC test",
  year: 2000,
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  lat: -23.5505,
  long: -46.6333,
  utc: -3,
  utcMode: "auto",
  timezone: "America/Sao_Paulo",
  location: request.location,
});
assert.equal(savedDocuments[1].utc, -3);
assert.equal(savedDocuments[1].utcMode, "auto");
assert.equal(savedDocuments[1].timezone, "America/Sao_Paulo");

console.log("Manual/automatic UTC selection and Firebase save passed.");
