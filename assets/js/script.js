import {
  QUICK_PICKS,
  DEFAULT_LOCATION,
  describeWeather,
  detail,
  samePlace,
  validPlace,
  addRecent,
  formatNumber,
  temperature,
  windSpeed,
  dayLabel,
  hourLabel,
  nextHours,
  forecastURL,
  searchURL,
  fetchJSON,
  validForecast,
  demoForecast,
} from "./weather.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage may be disabled. */
  }
}
const saved = read("atmos-recent", []);
const storedUnit = read("atmos-unit", "F");
const state = {
  unit: storedUnit === "C" ? "C" : "F",
  recent: Array.isArray(saved) ? saved.filter(validPlace).slice(0, 6) : [],
  place: DEFAULT_LOCATION,
  data: demoForecast(),
  demo: true,
  loading: false,
  stale: false,
};
let weatherController,
  searchController,
  weatherRequest = 0,
  searchRequest = 0,
  retryPlace = DEFAULT_LOCATION;
const status = (message, kind = "") => {
  $("status").textContent = message;
  $("status").className = "status" + (kind ? " " + kind : "");
};
function temp(v) {
  return formatNumber(temperature(v, state.unit), "°");
}
function icon(type, large = false) {
  // All markup is generated from a fixed, local icon library, never API strings.
  const sun =
    '<circle cx="40" cy="40" r="19" fill="#ffd27c"/><g stroke="#ffd27c" stroke-width="4" stroke-linecap="round"><path d="M40 11v7m0 44v7M11 40h7m44 0h7M20 20l5 5m30 30 5 5M20 60l5-5m30-30 5-5"/></g>';
  const cloud =
    '<path d="M21 65a14 14 0 0 1-2-28 20 20 0 0 1 38-5 17 17 0 0 1 1 33Z" fill="#e5f3ff"/><path d="M20 65a14 14 0 0 1-2-28c2-1 4-1 6-1a16 16 0 0 0 27 18c6-1 12-4 16-8a17 17 0 0 1-9 19Z" fill="#b9d9ef"/>';
  const icons = {
    sun,
    moon: '<path d="M60 17a27 27 0 1 0 3 46 27 27 0 0 1-3-46Z" fill="#f6e5b8"/><path d="m18 12 1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z" fill="#fff"/>',
    partly:
      '<g transform="translate(12 -8) scale(.85)">' +
      sun +
      '</g><g transform="translate(-2 7) scale(.92)">' +
      cloud +
      "</g>",
    cloud,
    fog:
      '<g transform="translate(8 -5) scale(.8)">' +
      cloud +
      '</g><g stroke="#c9e8f8" stroke-width="4" stroke-linecap="round"><path d="M16 58h47M22 68h36"/></g>',
    rain:
      '<g transform="translate(8 -5) scale(.8)">' +
      cloud +
      '</g><g stroke="#87d9ff" stroke-width="4" stroke-linecap="round"><path d="m26 58-4 10m19-10-4 10m19-10-4 10"/></g>',
    snow:
      '<g transform="translate(8 -5) scale(.8)">' +
      cloud +
      '</g><g fill="#fff"><circle cx="25" cy="62" r="3"/><circle cx="40" cy="66" r="3"/><circle cx="55" cy="62" r="3"/></g>',
    storm:
      '<g transform="translate(8 -5) scale(.8)">' +
      cloud +
      '</g><path d="m42 52-13 14h11l-3 11 16-17H42Z" fill="#ffd27c"/>',
  };
  const inner = icons[type] || icons.cloud;
  if (!large)
    return '<svg viewBox="0 0 80 80" aria-hidden="true">' + inner + "</svg>";
  return (
    '<svg viewBox="0 0 320 250" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#cceaff" opacity=".19"><circle cx="160" cy="120" r="108"/><circle cx="160" cy="120" r="87"/><circle cx="160" cy="120" r="65"/></g><g opacity=".5" fill="#e6f4ff"><circle cx="272" cy="42" r="3"/><circle cx="57" cy="164" r="3"/><circle cx="88" cy="42" r="2"/><circle cx="267" cy="183" r="2"/></g><g transform="translate(55 17) scale(2.65)">' +
    inner +
    "</g></svg>"
  );
}
const metricPaths = {
  wind: '<path d="M3 8h12c4 0 4-5 1-5-2 0-2 1-2 2M3 12h17c4 0 4 5 1 5-2 0-2-1-2-2M3 16h10"/>',
  humidity:
    '<path d="M12 2c-3 5-7 9-7 13a7 7 0 0 0 14 0c0-4-4-8-7-13ZM8 15c0 2 1 3 3 4"/>',
  rain: '<path d="M4 13a5 5 0 0 1 2-10 7 7 0 0 1 13 5 4 4 0 0 1-1 8h-2M7 16l-2 4m7-4-2 4m7-4-2 4"/>',
  sunset:
    '<path d="M2 18h20M5 22h14M7 18a5 5 0 0 1 10 0M12 2v5M3 9l3 3m15-3-3 3M9 6l3 3 3-3"/>',
};
function metricIcon(name) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    metricPaths[name] +
    "</svg>"
  );
}
function locationButton(place, active = false) {
  const b = el("button", "location-button");
  b.type = "button";
  if (active) b.setAttribute("aria-current", "true");
  const pin = el("span", "pin", "⌖");
  pin.setAttribute("aria-hidden", "true");
  const labels = el("span");
  labels.append(el("strong", "", place.name), el("small", "", detail(place)));
  b.append(pin, labels);
  b.addEventListener("click", () => {
    clearSearch();
    loadWeather(place, true);
  });
  return b;
}
function renderLocations() {
  $("quick-picks").replaceChildren(
    ...QUICK_PICKS.map((p) => locationButton(p, samePlace(p, state.place))),
  );
  $("recent").replaceChildren(
    ...(state.recent.length
      ? state.recent.map((p) => locationButton(p, samePlace(p, state.place)))
      : [el("p", "empty", "Your cities will appear here.")]),
  );
  $("clear").disabled = state.recent.length === 0;
}
function render() {
  const { data, place, unit, demo, stale } = state;
  const c = data.current,
    d = data.daily;
  const [description, type] = describeWeather(c.weather_code, c.is_day === 1);
  $("place").textContent = place.name;
  $("place-detail").textContent = detail(place);
  $("temperature").textContent = formatNumber(
    temperature(c.temperature_2m, unit),
  );
  $("temp-unit").textContent = "°" + unit;
  $("condition").textContent = description;
  $("feels").textContent =
    "Feels like " +
    temp(c.apparent_temperature) +
    " · High " +
    temp(d.temperature_2m_max[0]) +
    " / Low " +
    temp(d.temperature_2m_min[0]);
  $("badge").textContent = demo
    ? "DEMO DATA"
    : stale
      ? "LAST LOADED FORECAST"
      : "LIVE FORECAST";
  $("badge-dot").classList.toggle("demo", demo || stale);
  $("updated").textContent = demo
    ? "Illustrative sample · not current weather"
    : (stale ? "Last forecast · " : "Local forecast time · ") +
      c.time.replace("T", " ") +
      " " +
      (data.timezone_abbreviation || data.timezone);
  $("hero").dataset.theme =
    c.is_day !== 1
      ? "night"
      : ["rain", "storm", "fog", "snow"].includes(type)
        ? "rain"
        : "day";
  $("hero-art").innerHTML = icon(type, true);
  $("fahrenheit").setAttribute("aria-pressed", String(unit === "F"));
  $("celsius").setAttribute("aria-pressed", String(unit === "C"));
  const cards = [
    ["wind", "Wind", windSpeed(c.wind_speed_10m, unit)],
    ["humidity", "Humidity", formatNumber(c.relative_humidity_2m, "%")],
    [
      "rain",
      "Rain chance",
      formatNumber(d.precipitation_probability_max[0], "%"),
    ],
    ["sunset", "Sunset", clockLabel(d.sunset[0])],
  ];
  $("metrics").replaceChildren(
    ...cards.map(([name, label, value]) => {
      const card = el("article", "metric");
      const ico = el("span", "metric-icon");
      ico.innerHTML = metricIcon(name);
      const info = el("div");
      info.append(el("p", "", label), el("strong", "", value));
      card.append(ico, info);
      return card;
    }),
  );
  renderHourly(nextHours(data));
  $("week").replaceChildren(
    ...d.time.map((date, i) => {
      const row = el("div", "day-row");
      const [desc, kind] = describeWeather(d.weather_code[i]);
      const name = el("strong", "day-name", i === 0 ? "Today" : dayLabel(date));
      const ico = el("span", "day-icon");
      ico.innerHTML = icon(kind);
      ico.setAttribute("role", "img");
      ico.setAttribute("aria-label", desc);
      ico.title = desc;
      const range = el("span", "day-range");
      range.append(
        el("small", "", temp(d.temperature_2m_min[i])),
        el("strong", "", temp(d.temperature_2m_max[i])),
      );
      range.setAttribute(
        "aria-label",
        "Low " +
          temp(d.temperature_2m_min[i]) +
          ", high " +
          temp(d.temperature_2m_max[i]),
      );
      row.append(name, ico, range);
      return row;
    }),
  );
  renderLocations();
}
function clockLabel(iso) {
  if (typeof iso !== "string") return "—";
  const h = Number(iso.slice(11, 13)),
    m = iso.slice(14, 16);
  return Number.isInteger(h) && h >= 0 && h < 24 && /^\d\d$/.test(m)
    ? (h % 12 || 12) + ":" + m + (h < 12 ? " AM" : " PM")
    : "—";
}
function renderHourly(hours) {
  $("chart").replaceChildren();
  const samples = hours.filter((_, i) => i % 4 === 0);
  $("hourly").replaceChildren(
    ...samples.map((h) => {
      const card = el("div", "hour-card");
      const [name, kind] = describeWeather(h.code, h.isDay);
      const pic = el("span");
      pic.innerHTML = icon(kind);
      pic.setAttribute("role", "img");
      pic.setAttribute("aria-label", name);
      card.append(
        el("small", "", hourLabel(h.time)),
        pic,
        el("strong", "", temp(h.temp)),
      );
      return card;
    }),
  );
  const points = hours
    .map((h, i) => ({ i, v: temperature(h.temp, state.unit) }))
    .filter((p) => p.v !== null);
  if (points.length < 2) {
    $("chart").append(el("p", "empty", "Hourly data unavailable."));
    return;
  }
  const min = Math.min(...points.map((p) => p.v)) - 2,
    max = Math.max(...points.map((p) => p.v)) + 2;
  const width = 480,
    height = 165,
    x = (i) => 42 + (i / Math.max(hours.length - 1, 1)) * 420,
    y = (v) => 13 + ((max - v) / (max - min)) * 112;
  // Numeric coordinates and fixed labels only; no untrusted strings enter SVG.
  const line = points
    .map((p) => x(p.i).toFixed(2) + "," + y(p.v).toFixed(2))
    .join(" ");
  const grid = Array.from({ length: 4 }, (_, i) => {
    const v = max - ((max - min) * i) / 3,
      py = y(v).toFixed(2);
    return (
      '<line x1="42" y1="' +
      py +
      '" x2="462" y2="' +
      py +
      '" stroke="#33465e" stroke-dasharray="3 5"/><text x="0" y="' +
      (Number(py) + 4) +
      '">' +
      Math.round(v) +
      "°</text>"
    );
  }).join("");
  const ticks = [0, 6, 12, 18, 23]
    .filter((i) => hours[i])
    .map(
      (i) =>
        '<text x="' +
        x(i) +
        '" y="153" text-anchor="' +
        (i === 0 ? "start" : i === hours.length - 1 ? "end" : "middle") +
        '">' +
        hourLabel(hours[i].time) +
        "</text>",
    )
    .join("");
  const area = "42,126 " + line + " " + x(points.at(-1).i) + ",126";
  const svg =
    '<svg class="chart-svg" viewBox="0 0 ' +
    width +
    " " +
    height +
    '" role="img" aria-label="Hourly temperature chart, lowest ' +
    Math.min(...points.map((p) => p.v)) +
    " and highest " +
    Math.max(...points.map((p) => p.v)) +
    " degrees " +
    state.unit +
    '"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#79d3fc" stop-opacity=".28"/><stop offset="1" stop-color="#79d3fc" stop-opacity="0"/></linearGradient></defs>' +
    grid +
    '<polygon points="' +
    area +
    '" fill="url(#chart-fill)"/><polyline points="' +
    line +
    '" fill="none" stroke="#8bddff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>' +
    points
      .filter((p) => p.i % 4 === 0)
      .map(
        (p) =>
          '<circle cx="' +
          x(p.i) +
          '" cy="' +
          y(p.v) +
          '" r="3.8" fill="#b0e9ff" stroke="#17344c" stroke-width="1.5"/>',
      )
      .join("") +
    ticks +
    "</svg>";
  $("chart").innerHTML = svg;
}
function clearSearch() {
  searchController?.abort();
  searchRequest++;
  $("search-results").replaceChildren();
  $("city").value = "";
}
async function loadWeather(place, remember = false) {
  if (!validPlace(place)) return;
  retryPlace = place;
  weatherController?.abort();
  const controller = new AbortController();
  weatherController = controller;
  const request = ++weatherRequest;
  state.loading = true;
  $("refresh").disabled = true;
  status("Loading forecast for " + place.name + "…");
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const data = await fetchJSON(forecastURL(place), controller.signal);
    if (!validForecast(data))
      throw new Error("The forecast is incomplete. Please try again.");
    if (request !== weatherRequest) return;
    state.data = data;
    state.place = place;
    state.demo = false;
    state.stale = false;
    if (remember) {
      state.recent = addRecent(state.recent, place);
      write("atmos-recent", state.recent);
    }
    render();
    status("Forecast for " + place.name + " · local time");
  } catch (error) {
    if (request !== weatherRequest) return;
    if (!state.demo) {
      state.stale = true;
      render();
    }
    status(
      "Could not load " +
        place.name +
        ". " +
        (state.demo
          ? "Showing the labeled demo."
          : "Showing the last loaded forecast.") +
        " Select a city or refresh to try again.",
      "error",
    );
  } finally {
    clearTimeout(timer);
    if (request === weatherRequest) {
      state.loading = false;
      $("refresh").disabled = false;
    }
  }
}
$("search-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const value = $("city").value.trim();
  if (value.length < 2) return;
  searchController?.abort();
  const controller = new AbortController();
  searchController = controller;
  const request = ++searchRequest;
  const box = $("search-results");
  box.replaceChildren(el("p", "empty", "Searching…"));
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const data = await fetchJSON(searchURL(value), controller.signal);
    if (request !== searchRequest) return;
    const places = Array.isArray(data.results)
      ? data.results.filter(validPlace)
      : [];
    if (!places.length) {
      box.replaceChildren(
        el("p", "empty", "No cities found. Try a different spelling."),
      );
      return;
    }
    const choices = el("div", "results");
    choices.append(
      el("p", "empty", "Choose a location"),
      ...places.map((p) => locationButton(p)),
    );
    box.replaceChildren(choices);
  } catch (error) {
    if (request === searchRequest)
      box.replaceChildren(
        el("p", "empty", "Search unavailable. Please try again."),
      );
  } finally {
    clearTimeout(timer);
  }
});
$("city").addEventListener("input", () => {
  searchController?.abort();
  searchRequest++;
  $("search-results").replaceChildren();
});
$("refresh").addEventListener("click", () =>
  loadWeather(retryPlace, !samePlace(retryPlace, state.place)),
);
$("demo").addEventListener("click", () => {
  weatherController?.abort();
  weatherRequest++;
  state.loading = false;
  $("refresh").disabled = false;
  retryPlace = DEFAULT_LOCATION;
  state.place = DEFAULT_LOCATION;
  state.data = demoForecast();
  state.demo = true;
  state.stale = false;
  render();
  status("Demo mode · sample data, not a live forecast.");
});
$("clear").addEventListener("click", () => {
  state.recent = [];
  write("atmos-recent", []);
  renderLocations();
});
for (const [id, unit] of [
  ["fahrenheit", "F"],
  ["celsius", "C"],
])
  $(id).addEventListener("click", () => {
    state.unit = unit;
    write("atmos-unit", unit);
    render();
  });
render();
loadWeather(state.recent[0] || DEFAULT_LOCATION, false);
