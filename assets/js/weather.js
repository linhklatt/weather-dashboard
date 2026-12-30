// Data and formatting helpers, intentionally independent of the DOM.
export const QUICK_PICKS = [
  {
    id: 5391959,
    name: "San Francisco",
    admin1: "California",
    country: "United States",
    latitude: 37.7749,
    longitude: -122.4194,
  },
  {
    id: 5809844,
    name: "Seattle",
    admin1: "Washington",
    country: "United States",
    latitude: 47.6062,
    longitude: -122.3321,
  },
  {
    id: 5128581,
    name: "New York",
    admin1: "New York",
    country: "United States",
    latitude: 40.7128,
    longitude: -74.006,
  },
  {
    id: 2643743,
    name: "London",
    admin1: "England",
    country: "United Kingdom",
    latitude: 51.5072,
    longitude: -0.1276,
  },
];
export const DEFAULT_LOCATION = QUICK_PICKS[0];

export function describeWeather(code, day = true) {
  if (code === 0)
    return [day ? "Clear sky" : "Clear night", day ? "sun" : "moon"];
  if ([1, 2].includes(code)) return ["Partly cloudy", day ? "partly" : "cloud"];
  if (code === 3) return ["Overcast", "cloud"];
  if ([45, 48].includes(code)) return ["Fog", "fog"];
  if ([51, 53, 55, 56, 57].includes(code)) return ["Drizzle", "rain"];
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["Rain", "rain"];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ["Snow", "snow"];
  if ([95, 96, 99].includes(code)) return ["Thunderstorms", "storm"];
  return ["Conditions unavailable", "cloud"];
}
export const detail = (place) =>
  [...new Set([place.admin1, place.country].filter(Boolean))].join(", ");
export const samePlace = (a, b) => a && b && String(a.id) === String(b.id);
export const validPlace = (p) =>
  p &&
  p.id != null &&
  typeof p.name === "string" &&
  p.name.trim() &&
  Number.isFinite(p.latitude) &&
  Number.isFinite(p.longitude) &&
  Math.abs(p.latitude) <= 90 &&
  Math.abs(p.longitude) <= 180;
export function addRecent(list, place) {
  return [place, ...list.filter((p) => !samePlace(p, place))].slice(0, 6);
}
export const formatNumber = (value, suffix = "") =>
  Number.isFinite(value) ? Math.round(value) + suffix : "—";
export const temperature = (value, unit) =>
  Number.isFinite(value)
    ? Math.round(unit === "F" ? (value * 9) / 5 + 32 : value)
    : null;
export const windSpeed = (value, unit) =>
  formatNumber(
    Number.isFinite(value) && unit === "F" ? value / 1.609344 : value,
    unit === "F" ? " mph" : " km/h",
  );
export function dayLabel(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
}
export function hourLabel(iso) {
  const hour = Number(iso?.slice(11, 13));
  return Number.isInteger(hour) && hour >= 0 && hour < 24
    ? (hour % 12 || 12) + (hour < 12 ? " AM" : " PM")
    : "—";
}
export function nextHours(data, count = 24) {
  const h = data.hourly;
  const now = data.current.time;
  const start = h.time.findIndex((t) => t >= now);
  if (start < 0) return [];
  return h.time
    .slice(start, start + count)
    .map((time, i) => ({
      time,
      temp: h.temperature_2m[start + i],
      code: h.weather_code[start + i],
      isDay: h.is_day[start + i] === 1,
    }));
}
export function forecastURL(place) {
  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    timezone: "auto",
    forecast_days: "7",
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
    hourly: "temperature_2m,weather_code,is_day",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset",
  });
  return "https://api.open-meteo.com/v1/forecast?" + params;
}
export function searchURL(query) {
  return (
    "https://geocoding-api.open-meteo.com/v1/search?" +
    new URLSearchParams({
      name: query,
      count: "6",
      language: "en",
      format: "json",
    })
  );
}
export async function fetchJSON(url, signal, fetcher = fetch) {
  const res = await fetcher(url, { signal });
  if (!res.ok)
    throw new Error(
      res.status === 429
        ? "Weather service is busy. Try again shortly."
        : "Weather service is temporarily unavailable. Try again.",
    );
  return res.json();
}
export function validForecast(data) {
  const arrays = (obj, keys) =>
    obj &&
    keys.every(
      (k) => Array.isArray(obj[k]) && obj[k].length === obj.time.length,
    );
  return (
    data &&
    data.current &&
    typeof data.current.time === "string" &&
    Number.isFinite(data.current.temperature_2m) &&
    arrays(data.hourly, ["time", "temperature_2m", "weather_code", "is_day"]) &&
    data.hourly.time.length >= 24 &&
    arrays(data.daily, [
      "time",
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "precipitation_probability_max",
      "sunrise",
      "sunset",
    ]) &&
    data.daily.time.length >= 7 &&
    typeof data.timezone === "string"
  );
}
// A deterministic, explicitly labeled fixture. It is never presented as live weather.
export function demoForecast() {
  const days = Array.from(
    { length: 7 },
    (_, i) => "2026-06-" + String(12 + i).padStart(2, "0"),
  );
  const hourly = { time: [], temperature_2m: [], weather_code: [], is_day: [] };
  for (const date of days)
    for (let h = 0; h < 24; h++) {
      hourly.time.push(date + "T" + String(h).padStart(2, "0") + ":00");
      hourly.temperature_2m.push(
        Math.round((17 + 5 * Math.cos(((h - 15) * Math.PI) / 12)) * 10) / 10,
      );
      hourly.weather_code.push(h < 10 ? 3 : 2);
      hourly.is_day.push(h >= 6 && h <= 20 ? 1 : 0);
    }
  return {
    timezone: "America/Los_Angeles",
    timezone_abbreviation: "PDT",
    current: {
      time: days[0] + "T10:00",
      temperature_2m: 19,
      relative_humidity_2m: 68,
      apparent_temperature: 18,
      is_day: 1,
      weather_code: 2,
      wind_speed_10m: 17,
    },
    hourly,
    daily: {
      time: days,
      weather_code: [2, 0, 1, 3, 61, 2, 0],
      temperature_2m_max: [22, 24, 23, 20, 18, 21, 23],
      temperature_2m_min: [13, 14, 14, 12, 11, 12, 13],
      precipitation_probability_max: [5, 0, 5, 15, 70, 10, 0],
      sunrise: days.map((d) => d + "T05:47"),
      sunset: days.map((d) => d + "T20:34"),
    },
  };
}
