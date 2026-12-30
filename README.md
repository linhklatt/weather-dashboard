# Atmos · Weather Dashboard

A responsive weather explorer that turns forecast data into a clean, readable dashboard. Search for cities around the world, explore upcoming conditions, and switch between Fahrenheit and Celsius without reloading the forecast.

**Portfolio project by Linh Klatt** · Software Engineering

[Live site](https://linhklatt.github.io/weather-dashboard/) · [Source code](https://github.com/linhklatt/weather-dashboard)

![Atmos dashboard in intentionally labeled demo mode](assets/images/dashboard-preview.jpg)

## Features

- Current temperature, feels-like temperature, daily high and low, wind speed, humidity, rain probability, and sunset.
- An SVG temperature chart covering the next 24 hours and a seven-day outlook.
- City search with location disambiguation, quick picks, and locally saved recent searches.
- Instant °F / °C and mph / km/h switching, with remembered unit preference.
- Responsive dark interface, keyboard-friendly controls, semantic markup and accessible status announcements.
- Request cancellation, timeout handling, and clearly labeled demo or stale data when the forecast service cannot be reached.

## Run locally

No API credentials, framework, build steps, or npm packages are needed. Serve the repository over HTTP (ES modules do not load reliably from a file URL):

```bash
git clone https://github.com/linhklatt/weather-dashboard.git
cd weather-dashboard
python3 -m http.server 8080
```

Open [http://localhost:8080](http://localhost:8080) in your browser. Select **View demo** to explore a deterministic sample without relying on current conditions. Click **Refresh** to retrieve a fresh forecast. Demo values are illustrative and must not be used for weather-related decisions.

## Architecture

```text
index.html             Semantic dashboard layout
assets/css/style.css   Responsive design system
assets/js/script.js    UI rendering, state, request lifecycle
assets/js/weather.js   API URLs, normalization, pure formatting helpers
assets/images/         Local favicon and project assets
tests/weather.test.js   Node.js unit tests
```

The browser queries the [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api), then requests current, hourly, and daily data from the [Forecast API](https://open-meteo.com/en/docs). Weather data are kept in metric units internally and converted on display. All forecast timestamps use the selected city's timezone. Search history and preferences are stored only in the browser.

The app uses native JavaScript modules, Fetch, SVG, HTML and CSS. No frontend secrets or third-party UI dependencies are required. The free API is intended for noncommercial use; review [Open-Meteo's terms](https://open-meteo.com/en/terms) before commercial deployment.

## Testing

Node.js 20 or newer:

```bash
npm test
```

Tests verify unit conversion, weather-code mapping, deduplicated history, date formatting, URL encoding, fixture validation, hourly slicing, and HTTP error handling. They run without a network connection.

## Evolution

This project began as a server-side APIs coding challenge in 2022. The AI-assisted portfolio revision preserves its original goal of city search, weather summaries, forecasts and recent searches while removing the hard-coded weather key, improving the user experience, and separating data logic from rendering.

Weather data are provided by [Open-Meteo](https://open-meteo.com/), with geographic search data from GeoNames. Current conditions are model estimates, not emergency guidance.

