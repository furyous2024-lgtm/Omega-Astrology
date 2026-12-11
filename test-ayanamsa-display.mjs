import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const require = createRequire(import.meta.url);
globalThis.Astronomy = require("./js/astronomy.browser.js");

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
  "Ayanamsa Livre",
  "Ayanamsa GMS",
  "Freeza",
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

function chartResponse(ayanamsa, sunLongitude = 1) {
  const positions = Object.fromEntries(
    positionNames.map((name) => [name, { position: 1, speed: 0 }]),
  );
  positions.Sun.position = sunLongitude;
  return {
    success: true,
    julianDay: 2461375.5159528474,
    ayanamsa,
    ayanamsaValues: {
      Tropical: 0,
      Lahiri: 24.12345678912,
      Raman: 22.50000000004,
      "Ayanamsa Fixo": 24.25,
      Freeza: 0,
    },
    positions,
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
  if (
    request.selectedAyanamsaSystem === "Lahiri" &&
    request.selectedZodiacSystem !== "Freeza"
  ) {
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
  if (request.selectedZodiacSystem === "Freeza") {
    const usesLahiri = request.selectedAyanamsaSystem === "Lahiri";
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify(
          chartResponse(usesLahiri ? 24.12345678912 : 0, usesLahiri ? 224.57 : 248.8),
        );
      },
    };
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
assert.equal(options[3].textContent, "Ayanamsa Fixo (24.2500000000°)");

const preparedIauRequest = await prepareSwissRequest({
  location: "0, 0",
  lat: 0,
  long: 0,
  useCoordinates: true,
  selectedZodiacSystem: "Freeza",
  selectedAyanamsaSystem: "Ayanamsa Fixo",
  customAyanamsaValue: 24.25,
  customAyanamsaDegreesValue: -12.5,
  customAyanamsaDegrees: 12,
  customAyanamsaMinutes: 30,
  customAyanamsaSeconds: 15,
  customAyanamsaJulianDate: 2460000.5,
});
assert.equal(preparedIauRequest.selectedZodiacSystem, "Freeza");
assert.equal(preparedIauRequest.selectedAyanamsaSystem, "Tropical");
assert.equal(preparedIauRequest.customAyanamsaValue, 24.25);
assert.equal(preparedIauRequest.customAyanamsaDegreesValue, -12.5);
assert.equal(preparedIauRequest.customAyanamsaDegrees, 12);
assert.equal(preparedIauRequest.customAyanamsaMinutes, 30);
assert.equal(preparedIauRequest.customAyanamsaSeconds, 15);
assert.equal(preparedIauRequest.customAyanamsaJulianDate, 2460000.5);
assert.equal(options[options.length - 1].value, "Freeza");

const customAyanamsaSettings = {
  customAyanamsaDegreesValue: -12.5,
  customAyanamsaDegrees: 12,
  customAyanamsaMinutes: 30,
  customAyanamsaSeconds: 15,
  customAyanamsaJulianDate: 2460000.5,
};
for (const [ayanamsaSystem, customValues] of [
  [
    "Ayanamsa Livre",
    { customAyanamsaDegreesValue: customAyanamsaSettings.customAyanamsaDegreesValue },
  ],
  [
    "Ayanamsa GMS",
    {
      customAyanamsaDegrees: customAyanamsaSettings.customAyanamsaDegrees,
      customAyanamsaMinutes: customAyanamsaSettings.customAyanamsaMinutes,
      customAyanamsaSeconds: customAyanamsaSettings.customAyanamsaSeconds,
    },
  ],
]) {
  const customChart = await requestSwissChart({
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
    selectedAyanamsaSystem: ayanamsaSystem,
    selectedZodiacSystem: "Tropical",
    selectedCoordinateSystem: "Geocentric",
    selectedHouseSystem: "Placidus",
    ...customAyanamsaSettings,
    ...customValues,
  });
  for (const [key, value] of Object.entries(customAyanamsaSettings)) {
    assert.equal(customChart[0][key], value);
  }
}

const preparedLahiriIauRequest = await prepareSwissRequest({
  location: "0, 0",
  lat: 0,
  long: 0,
  useCoordinates: true,
  selectedZodiacSystem: "Freeza",
  selectedAyanamsaSystem: "Lahiri",
});
assert.equal(preparedLahiriIauRequest.selectedAyanamsaSystem, "Tropical");

const iauChartRequest = {
  location: "0, 0",
  lat: 0,
  long: 0,
  useCoordinates: true,
  year: 2026,
  month: 12,
  day: 1,
  hour: 0,
  minute: 22,
  utcMode: "manual",
  selectedZodiacSystem: "Freeza",
  selectedCoordinateSystem: "Geocentric",
  selectedHouseSystem: "Placidus",
};
const tropicalIauChart = await requestSwissChart({
  ...iauChartRequest,
  selectedAyanamsaSystem: "Tropical",
});
const lahiriIauChart = await requestSwissChart({
  ...iauChartRequest,
  selectedAyanamsaSystem: "Lahiri",
});
const tropicalSun = tropicalIauChart.find((item) => item.name === "Sun");
const lahiriSun = lahiriIauChart.find((item) => item.name === "Sun");
assert.equal(lahiriIauChart[0].ayanamsaSystem, "Tropical");
assert.equal(lahiriIauChart[0].ayanamsa, 0);
assert.equal(lahiriSun.position, tropicalSun.position);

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
ayanamsaSettingsSelect.value = "Lahiri";
zodiacSettingsSelect.value = "Freeza";
zodiacChangeHandlers.change();
assert.equal(ayanamsaSettingsSelect.value, "Tropical");
assert.equal(ayanamsaSettingsSelect.disabled, true);
ayanamsaSettingsSelect.value = "Lahiri";
zodiacSettingsSelect.value = "Tropical";
zodiacChangeHandlers.change();
assert.equal(ayanamsaSettingsSelect.disabled, false);
zodiacSettingsSelect.value = "Freeza";
zodiacChangeHandlers.change();
assert.equal(ayanamsaSettingsSelect.value, "Tropical");
assert.equal(ayanamsaSettingsSelect.disabled, true);
ayanamsaSettingsSelect.value = "Lahiri";
ayanamsaSelect.value = ayanamsaSettingsSelect.value;
const defaultIauChart = await requestSwissChart({
  ...iauChartRequest,
  selectedAyanamsaSystem: ayanamsaSelect.value,
});
const defaultIauSun = defaultIauChart.find((item) => item.name === "Sun");
assert.equal(defaultIauChart[0].ayanamsaSystem, "Tropical");
assert.equal(defaultIauChart[0].ayanamsa, 0);
assert.equal(defaultIauSun.position, tropicalSun.position);
console.log("Ayanamsa labels use the selected date's values without stale responses.");
