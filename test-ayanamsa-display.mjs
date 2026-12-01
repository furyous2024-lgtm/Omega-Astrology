import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

let ayanamsaSelect;
const zodiacSelect = { value: "Tropical" };
const customInputs = {
  customAyanamsaValue: { value: "0" },
  customAyanamsaDegreesValue: { value: "0" },
  customAyanamsaDegrees: { value: "0" },
  customAyanamsaMinutes: { value: "0" },
  customAyanamsaSeconds: { value: "0" },
  customAyanamsaJulianDate: { value: "2451545" },
};
globalThis.document = {
  addEventListener() {},
  getElementById(id) { return customInputs[id] || null; },
  querySelector(selector) {
    if (selector === '#system-settings select[name="ayanamsaSystem"]') {
      return ayanamsaSelect;
    }
    return selector === '#system-settings select[name="zodiacSystem"]'
      ? zodiacSelect
      : null;
  },
};
globalThis.window = {};

const { prepareSwissRequest, requestSwissChart } = await import("./js/localSwiss.js");
const options = [
  "Tropical",
  "Lahiri",
  "Raman",
  "Ayanamsa Fixo",
  "IAU Real Constellations",
].map(
  (value) => ({
    value,
    textContent: value,
    dataset: {},
  }),
);
ayanamsaSelect = {
  options,
  value: "Lahiri",
};

const positionNames = [
  "Sun",
  "Moon",
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
  "Pluto",
  "Chiron",
  "Ceres",
  "Pallas",
  "Juno",
  "Vesta",
  "North Node",
  "South Node",
  "Lilith",
  "Priapus",
  "Ascendant Symbol",
  "Midheaven",
  "Descendant",
  "Imum Coeli",
  "Vertex",
  "Anti-Vertex",
  "Part of Fortune",
  "Part of Spirit",
  "Galactic Center",
];

function chartResponse(ayanamsa) {
  return {
    success: true,
    julianDay: 2451545,
    ayanamsa,
    ayanamsaValues: {
      Tropical: 0,
      Lahiri: 24.12345678912,
      Raman: 22.50000000004,
      "Ayanamsa Fixo": 0,
    },
    positions: Object.fromEntries(
      positionNames.map((name) => [name, { position: 1, speed: 0 }]),
    ),
    houseCusps: Array.from({ length: 12 }, (_, index) => ({
      house: index + 1,
      position: index * 30,
    })),
    fixedStars: [],
  };
}

let releaseFirstResponse;
let signalFirstRequest;
globalThis.fetch = async (_url, options) => {
  if (_url === "/data/cities.json") {
    return { ok: true, status: 200, async json() { return []; } };
  }
  const request = JSON.parse(options.body);
  if (request.selectedAyanamsaSystem === "Lahiri") {
    signalFirstRequest();
    return new Promise((resolve) => {
      releaseFirstResponse = () => resolve({
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify(chartResponse(24.12345678912));
        },
      });
    });
  }
  return {
    ok: true,
    status: 200,
    async text() {
      return JSON.stringify(chartResponse(22.50000000004));
    },
  };
};

const firstRequestStarted = new Promise((resolve) => {
  signalFirstRequest = resolve;
});
const firstChart = requestSwissChart({
  location: "0, 0",
  lat: 0,
  long: 0,
  useCoordinates: true,
  year: 2000,
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  utcMode: "manual",
  selectedAyanamsaSystem: "Lahiri",
  selectedZodiacSystem: "Tropical",
  selectedCoordinateSystem: "Geocentric",
  selectedHouseSystem: "Placidus",
});
await firstRequestStarted;

ayanamsaSelect.value = "Raman";
await requestSwissChart({
  location: "0, 0",
  lat: 0,
  long: 0,
  useCoordinates: true,
  year: 2000,
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  utcMode: "manual",
  selectedAyanamsaSystem: "Raman",
  selectedZodiacSystem: "Tropical",
  selectedCoordinateSystem: "Geocentric",
  selectedHouseSystem: "Placidus",
});

releaseFirstResponse();
await firstChart;

assert.equal(options[1].textContent, "Lahiri (24.1234567891°)");
assert.equal(options[2].textContent, "Raman (22.5000000000°)");
assert.equal(options[3].textContent, "Ayanamsa Fixo");

const preparedIauRequest = await prepareSwissRequest({
  location: "0, 0",
  lat: 0,
  long: 0,
  useCoordinates: true,
  selectedZodiacSystem: "IAU Real Constellations",
  selectedAyanamsaSystem: "Ayanamsa Fixo",
  customAyanamsaValue: 24.25,
  customAyanamsaDegreesValue: -12.5,
  customAyanamsaDegrees: 12,
  customAyanamsaMinutes: 30,
  customAyanamsaSeconds: 15,
  customAyanamsaJulianDate: 2460000.5,
});
assert.equal(preparedIauRequest.selectedZodiacSystem, "IAU Real Constellations");
assert.equal(preparedIauRequest.selectedAyanamsaSystem, "Ayanamsa Fixo");
assert.equal(preparedIauRequest.customAyanamsaValue, 24.25);
assert.equal(preparedIauRequest.customAyanamsaDegreesValue, -12.5);
assert.equal(preparedIauRequest.customAyanamsaDegrees, 12);
assert.equal(preparedIauRequest.customAyanamsaMinutes, 30);
assert.equal(preparedIauRequest.customAyanamsaSeconds, 15);
assert.equal(preparedIauRequest.customAyanamsaJulianDate, 2460000.5);
assert.equal(options[options.length - 1].value, "IAU Real Constellations");

const preparedLahiriIauRequest = await prepareSwissRequest({
  location: "0, 0",
  lat: 0,
  long: 0,
  useCoordinates: true,
  selectedZodiacSystem: "IAU Real Constellations",
  selectedAyanamsaSystem: "Lahiri",
});
assert.equal(preparedLahiriIauRequest.selectedAyanamsaSystem, "Lahiri");

const zodiacChangeHandlers = {};
const settingsListeners = {};
const zodiacSettingsSelect = {
  value: "Tropical",
  addEventListener(type, handler) {
    zodiacChangeHandlers[type] = handler;
  },
};
const ayanamsaSettingsSelect = {
  value: "Tropical",
  disabled: true,
  title: "",
  dispatchEvent(event) {
    this.lastEvent = event;
  },
};
runInNewContext(
  readFileSync(new URL("./js/iau13Settings.js", import.meta.url), "utf8"),
  {
    document: {
      addEventListener(type, handler) {
        settingsListeners[type] = handler;
      },
      querySelector(selector) {
        if (selector.endsWith('[name="zodiacSystem"]')) {
          return zodiacSettingsSelect;
        }
        return selector.endsWith('[name="ayanamsaSystem"]')
          ? ayanamsaSettingsSelect
          : null;
      },
    },
    window: {},
    Event: class {
      constructor(type, options) {
        this.type = type;
        this.bubbles = options.bubbles;
      }
    },
  },
);
settingsListeners.DOMContentLoaded();
zodiacSettingsSelect.value = "IAU Real Constellations";
zodiacChangeHandlers.change();
assert.equal(ayanamsaSettingsSelect.value, "IAU Real Constellations");
assert.equal(ayanamsaSettingsSelect.disabled, false);
assert.equal(ayanamsaSettingsSelect.lastEvent.type, "change");
ayanamsaSettingsSelect.value = "Lahiri";
zodiacSettingsSelect.value = "Tropical";
zodiacChangeHandlers.change();
zodiacSettingsSelect.value = "IAU Real Constellations";
zodiacChangeHandlers.change();
assert.equal(ayanamsaSettingsSelect.value, "Lahiri");
ayanamsaSettingsSelect.value = "Tropical";
assert.equal(ayanamsaSettingsSelect.value, "Tropical");
console.log("Ayanamsa labels use the selected date's values without stale responses.");
