import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LOCATION,
  QUICK_PICKS,
  describeWeather,
  temperature,
  windSpeed,
  formatNumber,
  addRecent,
  validPlace,
  dayLabel,
  hourLabel,
  nextHours,
  forecastURL,
  searchURL,
  fetchJSON,
  validForecast,
  demoForecast,
} from "../assets/js/weather.js";

test("unit conversions and missing data", () => {
  assert.equal(temperature(0, "F"), 32);
  assert.equal(temperature(20, "F"), 68);
  assert.equal(temperature(-5, "C"), -5);
  assert.equal(temperature(null, "F"), null);
  assert.equal(windSpeed(16.09344, "F"), "10 mph");
  assert.equal(windSpeed(20, "C"), "20 km/h");
  assert.equal(formatNumber(null, "%"), "—");
  assert.equal(windSpeed(null, "F"), "—");
});
test("WMO codes and night icons", () => {
  assert.deepEqual(describeWeather(0, false), ["Clear night", "moon"]);
  assert.equal(describeWeather(95)[1], "storm");
  assert.equal(describeWeather(73)[1], "snow");
  assert.equal(describeWeather(999)[0], "Conditions unavailable");
});
test("history is deduplicated and bounded", () => {
  const list = Array.from({ length: 8 }, (_, i) => ({
    ...DEFAULT_LOCATION,
    id: i,
  }));
  const selected = list[5];
  const next = addRecent(list, selected);
  assert.equal(next[0].id, 5);
  assert.equal(next.length, 6);
  assert.equal(next.filter((p) => p.id === 5).length, 1);
  assert.equal(validPlace(DEFAULT_LOCATION), true);
  assert.equal(validPlace({ ...DEFAULT_LOCATION, latitude: 100 }), false);
});
test("local dates/hours never use the viewer timezone", () => {
  assert.equal(dayLabel("2026-06-12"), "Fri");
  assert.equal(hourLabel("2026-06-12T00:00"), "12 AM");
  assert.equal(hourLabel("2026-06-12T15:00"), "3 PM");
});
test("forecast and search URL encoding", () => {
  const url = new URL(forecastURL(QUICK_PICKS[1]));
  assert.equal(url.searchParams.get("timezone"), "auto");
  assert.equal(url.searchParams.get("forecast_days"), "7");
  assert.equal(
    new URL(searchURL("São Paulo & test")).searchParams.get("name"),
    "São Paulo & test",
  );
  assert.equal(url.searchParams.has("apikey"), false);
});
test("forecast fixture and hourly slicing", () => {
  const d = demoForecast();
  assert.equal(validForecast(d), true);
  const h = nextHours(d);
  assert.equal(h.length, 24);
  assert.equal(h[0].time, d.current.time);
  assert.equal(h.at(-1).time, "2026-06-13T09:00");
  assert.equal(validForecast({ ...d, daily: { time: [] } }), false);
  assert.equal(
    validForecast({ ...d, current: { temperature_2m: null } }),
    false,
  );
  assert.deepEqual(
    nextHours({ ...d, current: { time: "2099-01-01T00:00" } }),
    [],
  );
});
test("network helper handles HTTP errors", async () => {
  await assert.rejects(
    fetchJSON("https://example.invalid", undefined, async () => ({
      ok: false,
      status: 429,
    })),
    /busy/,
  );
  await assert.rejects(
    fetchJSON("https://example.invalid", undefined, async () => ({
      ok: false,
      status: 500,
    })),
    /unavailable/,
  );
  assert.deepEqual(
    await fetchJSON("https://example.invalid", undefined, async () => ({
      ok: true,
      json: async () => ({ ok: 1 }),
    })),
    { ok: 1 },
  );
});
