# PixelMaps

## v8: exploration & planning release

Pixel Explore searches mapped attractions, heritage, viewpoints, beaches, trailheads, hotels, food and transport around a selected origin, with distance and explicitly mapped accessibility filters. Golden Hour uses Open-Meteo daylight and forecast data, estimates the sun-elevation window up to six degrees, and times arrival at a route endpoint. Time Budget checks ten candidate round trips against the routing service distance/time matrix. Adventure provides private manually logged places and walks, custom challenges and a journal; existing opt-in Journey Replay handles GPS separately. Saved places support collections, notes and map pins. Pixel Scenic ranks provider alternatives using actual mapped feature proximity and sampled elevation with adjustable weights. If the overlay provider fails, it uses a partial comparison with named mapped parks, viewpoints and beaches when available; missing coverage is not invented. GeoJSON export, route limit indicators, desktop drag reordering and existing accessible stop controls, itinerary sharing with stop durations and optional planned arrival times, automatic device appearance and eight map styles extend existing tools. Terrain uses OpenTopoMap (CC BY-SA); Retro and Pixel Art recolor real geography, not generated maps. Navigation voice prefers available higher-quality device voices; includes voice preview, speech speed and volume and opt-in browser-provided online voices. No additional AI or paid service. App-shell PWA cache does not cache map tiles or provider requests.

Limitations: Leaflet raster maps do not expose rotation; no traffic data, PixelID sync, shared editing or full offline map tiles are configured. Scenic metrics are approximations, not crowd/noise measurements. Discovery is not verified editorial ranking, and provider data may be incomplete. Voice quality depends on installed OS/browser voices.

## v7: spoken guidance and city discovery

After calculating a route, select Start navigation to preview every maneuver with browser speech synthesis, or start foreground GPS guidance after location permission. Live guidance matches fixes to the selected route locally; inaccurate fixes are ignored and likely off-route positions warn the user. It is not a certified navigation device, does not provide automatic rerouting or background guarantees, and voices depend on available browser/OS speech services. Recalculate previously saved routes to load maneuver coordinates required for GPS guidance. Search for a city or town to open the discovery panel with categorized nearby mapped attractions, parks, museums, lookouts, food, shopping and stations. Discovery uses Photon reverse geocoding filtered by map data categories and distance, not verified popularity ratings.

## v6: easier navigation and accessibility

A map-first desktop rail and docked details panel, expanded phone touch targets, keyboard search suggestion navigation, focus indicators, skip links, accessible live status updates, and local accessibility preferences (contrast, text size, motion). New functions: satellite imagery (Esri World Imagery, provider-dependent), area and nearby category searches using Photon, direct coordinate search, reverse lookup, explicitly shareable pins, straight-line measurement, and automatic route recalculation with travel mode or stop changes. Maps and results may be incomplete and external services may be rate limited; no live traffic, Street View, reviews, or scheduled public transit data is supplied.

## Map-first interface (v5)

The primary navigation is Explore, Directions, Saved, and Tools. Search results have place details, favourites, and a direct directions action; directions have start/destination inputs, optional stops and mapped manoeuvres. The mobile panel has three height states (tap or drag the handle), a persistent navigation bar, and map controls positioned around the active panel. All ten original tools remain available in Tools. Search recents and saved places are stored locally alongside existing workspaces.


A standalone, static, privacy-conscious mapping workspace for the Pixel ecosystem. No AI, server, API credentials, login or build command required.

## Run and deploy

Open `index.html` through a local HTTP server (e.g. `python3 -m http.server 8000` inside this folder), or place all files in the root of a GitHub Pages repository. In GitHub Settings → Pages, choose "Deploy from a branch", then the `main` branch and root folder. HTTPS is needed for the browser's geolocation access and recommended for clipboard access. Set a custom domain in Pages and configure DNS only if you own the domain.

## Ten tools

- **Route Studio:** Map click/search, drag and reorder waypoints, undo/redo, clear, loop generation, walking/cycling/driving routes, route alternatives, GPX/KML export, GPX/KML/GeoJSON import. Imported tracks initially use a speed-based estimate until recalculated.
- **Route DNA:** Compare alternatives against adjustable preferences using network travel time, proximity to OSM greenery/water/path types, and sampled elevation where available. Crowd levels have no provider; the crowd control is disabled. Ranking does not directly modify the routing graph.
- **PixelLens:** On-demand community-mapped layers, including parks, water, toilets, fountains, picnic areas, street lighting, explicitly tagged wheelchair access, historic places, food and viewpoints. Layer coverage is incomplete; a lack of results doesn't establish absence.
- **TimeReach:** Sample candidate destinations around up to three origins and request network-duration matrices. Interpolate approximate reach boundaries with visible overlap; not exact routing isochrones. 
- **Route Cinema:** Local route-follow camera playback at adjustable speed/zoom and route sharing. No video export.
- **Journey Replay:** Opt-in GPS tracking while the page is open, local recordings, map playback, GPX export and deletion. Location permissions are required, and background tracking is not guaranteed.
- **Detour Mode:** Find mapped places near a route, then calculate up to three candidate detours to compare extra travel time.
- **Map Workspaces:** Local storage, switch, rename, duplicate, remove, overlay another workspace's route, backup and import. Backups intentionally exclude GPS recordings.
- **Day Planner:** Editable stop durations, start time, calculated stop arrival and finish times, itinerary export.
- **Route Inspector:** Route distance/time, sampled public elevation data, approximate proximity to mapped landscapes/path types, nearby facilities.

## Services and limitations

Leaflet 1.9.4 (CDN), OpenStreetMap standard tiles, Photon search, FOSSGIS OSRM routing, Overpass (Private.coffee with FOSSGIS fallback), and Open-Meteo Elevation API. These public services need internet and may throttle, fail, or change their usage terms. The map loads tiles on demand; no bulk downloading. Routing calls are spaced by at least 1.05 seconds. Overpass queries are explicitly triggered and bounded by area and output count. Before scaling to public production traffic, arrange suitable providers or self-host the services and review their policies. Attribution is shown on the map.

- OpenStreetMap tile policy: https://operations.osmfoundation.org/policies/tiles/
- Routing usage policy: https://routing.openstreetmap.de/about.html
- Photon: https://photon.komoot.io/
- Overpass: https://overpass.private.coffee/ and https://wiki.openstreetmap.org/wiki/Overpass_API
- Elevation: https://open-meteo.com/en/docs/elevation-api
- Routes are estimates and may not reflect current closures, route suitability, or conditions.
- True offline mapping, live traffic, cloud account synchronization, exact network isochrones and direct preference-aware graph routing are not implemented. 
- Location recordings remain in local browser storage, but a route or search request sends relevant coordinates to the public data provider. A shared link contains waypoint coordinates; do not share sensitive locations.
- The app cannot authenticate with PixelID until an integration and consent flow are separately configured.

## V9 responsive interaction update

PixelMaps measures the visual viewport (including a shrinking embedded viewport), prioritises the active search or route form during text entry, and hides duplicate map controls while editing. On phones, drag the bottom sheet by its handle or title; it follows the pointer and snaps to peek, half, expanded or map-only states. Swipe the bottom navigation to change tabs, or swipe categories horizontally. On desktop, drag the sidebar's right-hand edge to resize it, double-click to reset, or use arrow keys when focused. Drag the category row with a mouse or use a trackpad. Reduced-motion settings remain respected. Native Leaflet pan and zoom gestures are kept separate from UI gestures.

## V10 route clarity and transport

Driving has an Avoid tolls switch; it requests Valhalla's `auto.exclude_tolls` and `use_tolls:0` restrictions, and rejects any returned trip for which `has_toll` is not explicitly false. Mapping can be incomplete; verify signs and charges. The toll setting applies to road directions, not matrix-based reach/budget tools. Toll-avoiding directions use user-initiated requests with a two-second throttle, bounded in-memory cache, and `X-Client-Id: hellven73.github.io/pixelmaps`. [Usage notice](https://github.com/valhalla/valhalla/discussions/6628). The service is provided without an SLA. The selected route uses a high-contrast white casing and purple stroke, and alternative routes can be selected directly on the map.

Public transport uses [Transitous](https://transitous.org/) and its [data sources](https://transitous.org/sources/) for timetable-based journeys, including route alternatives, departure/arrival times, walking connections, boarding and alighting stops, and real-time details when supplied. Public transport supports two points per request, with explicit search, a two-second throttle and short-lived in-memory caching. Coordinate requests go to the selected provider; no account is required. External planners are available for unavailable services. No schedules, fares, or real-time data are fabricated. Times are displayed in the device time zone. Confirm services with operators. Contact: https://github.com/hellven73/pixelmaps/issues.

This deployment is free and non-commercial and follows the [Transitous API usage policy](https://transitous.org/api/). The PixelMaps project source is MIT-licensed; third-party map data and services retain their own licensing and terms.

### v10.4 — Map rendering and trackpad compatibility
Leaflet 1.9.4 JavaScript, stylesheet and image assets are served locally with their original BSD-2-Clause license under `vendor/leaflet/`. The upstream stylesheet includes Safari-specific tile rendering fixes. Standard tiles render without a per-image CSS filter, route vectors use SVG, and map size is refreshed on container resize and tab restoration. Desktop Safari gesture events are handled only over the map; Leaflet retains native mobile touch and ordinary wheel controls. Failed tile loads show a retry control rather than leaving an unexplained empty map. No map tile prefetch or persistent third-party tile caching is added.
