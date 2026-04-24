const { stones, history, sources, routeOrder } = window.boundaryStoneData;

const state = {
  selectedId: null,
  filter: "all",
  search: "",
  routeVisible: true
};

const statusLabels = {
  visible: "Visible",
  hidden: "Hidden or partly buried",
  restricted: "Restricted access",
  relocated: "Moved or rescued",
  missing: "Missing"
};

const sourceById = Object.fromEntries(sources.map((source) => [source.id, source]));

const map = L.map("map", {
  zoomControl: false,
  scrollWheelZoom: true
});

L.control.zoom({ position: "bottomleft" }).addTo(map);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19
}).addTo(map);

const enrichedStones = stones.map((stone) => ({
  ...stone,
  latLng: osGridToLatLon(stone.grid)
}));

const markerLayer = L.layerGroup().addTo(map);
let routeLine = null;
const markers = new Map();

const selectedStone = document.querySelector("#selectedStone");
const stoneList = document.querySelector("#stoneList");
const searchInput = document.querySelector("#searchInput");
const filterButtons = [...document.querySelectorAll(".filter-button")];
const fitRouteButton = document.querySelector("#fitRoute");
const toggleRouteButton = document.querySelector("#toggleRoute");

document.querySelector("#stoneCount").textContent = enrichedStones.length;
document.querySelector("#survivingCount").textContent = enrichedStones.filter((stone) => stone.category !== "missing").length;

renderHistory();
renderSources();
renderRoute();
renderMarkers();
renderList();
fitAll();
selectStone("MB1", { pan: false });

searchInput.addEventListener("input", (event) => {
  state.search = event.target.value.trim().toLowerCase();
  renderMarkers();
  renderList();
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    filterButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    renderMarkers();
    renderList();
  });
});

fitRouteButton.addEventListener("click", fitAll);

toggleRouteButton.addEventListener("click", () => {
  state.routeVisible = !state.routeVisible;
  toggleRouteButton.setAttribute("aria-pressed", String(state.routeVisible));
  if (routeLine) {
    routeLine.setStyle({ opacity: state.routeVisible ? 0.78 : 0 });
  }
});

if (window.lucide) {
  window.lucide.createIcons();
}

function renderHistory() {
  const timeline = document.querySelector("#historyTimeline");
  timeline.innerHTML = history
    .map(
      (item) => `
        <article class="timeline-item">
          <strong>${escapeHtml(item.year)} - ${escapeHtml(item.title)}</strong>
          <p>${escapeHtml(item.text)}</p>
        </article>
      `
    )
    .join("");
}

function renderSources() {
  const sourceList = document.querySelector("#sourceList");
  sourceList.innerHTML = sources
    .map(
      (source) => `
        <article>
          <a href="${source.url}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}</a>
          <p>${escapeHtml(source.publisher)}. ${escapeHtml(source.note)}</p>
        </article>
      `
    )
    .join("");
}

function renderRoute() {
  const stoneById = new Map(enrichedStones.map((stone) => [stone.id, stone]));
  const latLngs = routeOrder.map((id) => stoneById.get(id)?.latLng).filter(Boolean);

  routeLine = L.polyline(latLngs, {
    color: "#276b55",
    dashArray: "8 10",
    opacity: 0.78,
    weight: 4
  }).addTo(map);
}

function renderMarkers() {
  markerLayer.clearLayers();
  markers.clear();

  getVisibleStones().forEach((stone) => {
    const marker = L.marker(stone.latLng, {
      icon: L.divIcon({
        className: "",
        html: `<div class="marker-pin ${stone.category}">${stone.number}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -14]
      }),
      title: `${stone.id} ${stone.area}`
    });

    marker.bindPopup(`
      <div class="popup-title">${escapeHtml(stone.id)} - ${escapeHtml(stone.area)}</div>
      <p class="popup-note">${escapeHtml(stone.note)}</p>
    `);

    marker.on("click", () => selectStone(stone.id));
    marker.addTo(markerLayer);
    markers.set(stone.id, marker);
  });
}

function renderList() {
  const visibleStones = getVisibleStones();

  if (!visibleStones.length) {
    stoneList.innerHTML = `<p class="popup-note">No stones match this filter.</p>`;
    return;
  }

  stoneList.innerHTML = visibleStones
    .map(
      (stone) => `
        <button class="stone-row ${stone.id === state.selectedId ? "is-selected" : ""}" type="button" data-id="${stone.id}">
          <strong>${escapeHtml(stone.id.replace("ex-", ""))}</strong>
          <span>
            <h3>${escapeHtml(stone.area)}</h3>
            <p>${escapeHtml(stone.grid)} - ${escapeHtml(statusLabels[stone.category])}</p>
          </span>
        </button>
      `
    )
    .join("");

  stoneList.querySelectorAll(".stone-row").forEach((button) => {
    button.addEventListener("click", () => selectStone(button.dataset.id));
  });
}

function selectStone(id, options = {}) {
  const stone = enrichedStones.find((item) => item.id === id);
  if (!stone) return;

  state.selectedId = id;
  selectedStone.innerHTML = `
    <p class="eyebrow">Selected stone</p>
    <h2>${escapeHtml(stone.id)} - ${escapeHtml(stone.area)}</h2>
    <span class="status-pill status-${stone.category}">${escapeHtml(statusLabels[stone.category])}</span>
    <p>${escapeHtml(stone.history)}</p>
    <div class="selected-grid">
      <div class="fact">
        <strong>OS grid ref</strong>
        <span>${escapeHtml(stone.grid)}</span>
      </div>
      <div class="fact">
        <strong>Access</strong>
        <span>${escapeHtml(stone.access)}</span>
      </div>
      <div class="fact">
        <strong>Condition</strong>
        <span>${escapeHtml(stone.condition)}</span>
      </div>
      <div class="fact">
        <strong>Address</strong>
        <span>${escapeHtml(stone.address)}</span>
      </div>
    </div>
    <p>${escapeHtml(stone.note)}</p>
    <p class="source-note">Source: ${stone.sources
      .map((sourceId) => {
        const source = sourceById[sourceId];
        return source ? `<a href="${source.url}" target="_blank" rel="noreferrer">${escapeHtml(source.publisher)}</a>` : "";
      })
      .filter(Boolean)
      .join(", ")}</p>
  `;

  renderList();

  const marker = markers.get(id);
  if (options.pan !== false) {
    map.setView(stone.latLng, Math.max(map.getZoom(), 15), { animate: true });
    marker?.openPopup();
  }
}

function fitAll() {
  const bounds = L.latLngBounds(enrichedStones.map((stone) => stone.latLng));
  map.fitBounds(bounds.pad(0.12));
}

function getVisibleStones() {
  return enrichedStones.filter((stone) => {
    const matchesFilter = state.filter === "all" || stone.category === state.filter;
    const haystack = `${stone.id} ${stone.grid} ${stone.address} ${stone.area} ${stone.condition} ${stone.note}`.toLowerCase();
    const matchesSearch = !state.search || haystack.includes(state.search);
    return matchesFilter && matchesSearch;
  });
}

function osGridToLatLon(gridRef) {
  const { easting, northing } = parseGridRef(gridRef);

  const airy = {
    a: 6377563.396,
    b: 6356256.909
  };
  const natGrid = {
    f0: 0.9996012717,
    lat0: degToRad(49),
    lon0: degToRad(-2),
    n0: -100000,
    e0: 400000
  };

  const e2 = 1 - (airy.b * airy.b) / (airy.a * airy.a);
  const n = (airy.a - airy.b) / (airy.a + airy.b);
  let lat = natGrid.lat0;
  let meridionalArc = 0;

  do {
    lat = (northing - natGrid.n0 - meridionalArc) / (airy.a * natGrid.f0) + lat;
    meridionalArc = calculateMeridionalArc(lat, natGrid.lat0, airy.b, natGrid.f0, n);
  } while (Math.abs(northing - natGrid.n0 - meridionalArc) >= 0.00001);

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);
  const nu = (airy.a * natGrid.f0) / Math.sqrt(1 - e2 * sinLat * sinLat);
  const rho = (airy.a * natGrid.f0 * (1 - e2)) / Math.pow(1 - e2 * sinLat * sinLat, 1.5);
  const eta2 = nu / rho - 1;
  const dE = easting - natGrid.e0;
  const secLat = 1 / cosLat;

  const vii = tanLat / (2 * rho * nu);
  const viii = (tanLat / (24 * rho * Math.pow(nu, 3))) * (5 + 3 * tanLat ** 2 + eta2 - 9 * tanLat ** 2 * eta2);
  const ix = (tanLat / (720 * rho * Math.pow(nu, 5))) * (61 + 90 * tanLat ** 2 + 45 * tanLat ** 4);
  const x = secLat / nu;
  const xi = (secLat / (6 * Math.pow(nu, 3))) * (nu / rho + 2 * tanLat ** 2);
  const xii = (secLat / (120 * Math.pow(nu, 5))) * (5 + 28 * tanLat ** 2 + 24 * tanLat ** 4);
  const xiia = (secLat / (5040 * Math.pow(nu, 7))) * (61 + 662 * tanLat ** 2 + 1320 * tanLat ** 4 + 720 * tanLat ** 6);

  const osgbLat = lat - vii * dE ** 2 + viii * dE ** 4 - ix * dE ** 6;
  const osgbLon = natGrid.lon0 + x * dE - xi * dE ** 3 + xii * dE ** 5 - xiia * dE ** 7;
  const wgs84 = helmertToWgs84(osgbLat, osgbLon, 0, airy);

  return [wgs84.lat, wgs84.lon];
}

function parseGridRef(gridRef) {
  const clean = gridRef.toUpperCase().replace(/\s+/g, "");
  const match = clean.match(/^([A-Z]{2})(\d+)$/);
  if (!match || match[2].length % 2 !== 0) {
    throw new Error(`Invalid OS grid reference: ${gridRef}`);
  }

  const letters = "ABCDEFGHJKLMNOPQRSTUVWXYZ";
  const first = letters.indexOf(match[1][0]);
  const second = letters.indexOf(match[1][1]);
  const half = match[2].length / 2;
  const numericEasting = match[2].slice(0, half).padEnd(5, "0");
  const numericNorthing = match[2].slice(half).padEnd(5, "0");

  if (first < 0 || second < 0) {
    throw new Error(`Invalid OS grid letters: ${gridRef}`);
  }

  const e100km = ((first - 2) % 5) * 5 + (second % 5);
  const n100km = 19 - Math.floor(first / 5) * 5 - Math.floor(second / 5);

  return {
    easting: e100km * 100000 + Number(numericEasting),
    northing: n100km * 100000 + Number(numericNorthing)
  };
}

function calculateMeridionalArc(lat, lat0, b, f0, n) {
  return (
    b *
    f0 *
    ((1 + n + (5 / 4) * n ** 2 + (5 / 4) * n ** 3) * (lat - lat0) -
      (3 * n + 3 * n ** 2 + (21 / 8) * n ** 3) * Math.sin(lat - lat0) * Math.cos(lat + lat0) +
      ((15 / 8) * n ** 2 + (15 / 8) * n ** 3) * Math.sin(2 * (lat - lat0)) * Math.cos(2 * (lat + lat0)) -
      (35 / 24) * n ** 3 * Math.sin(3 * (lat - lat0)) * Math.cos(3 * (lat + lat0)))
  );
}

function helmertToWgs84(lat, lon, height, sourceEllipsoid) {
  const source = geodeticToCartesian(lat, lon, height, sourceEllipsoid.a, sourceEllipsoid.b);
  const tx = 446.448;
  const ty = -125.157;
  const tz = 542.06;
  const scale = -20.4894 * 1e-6;
  const rx = secondsToRadians(0.1502);
  const ry = secondsToRadians(0.247);
  const rz = secondsToRadians(0.8421);

  const transformed = {
    x: tx + (1 + scale) * source.x - rz * source.y + ry * source.z,
    y: ty + rz * source.x + (1 + scale) * source.y - rx * source.z,
    z: tz - ry * source.x + rx * source.y + (1 + scale) * source.z
  };

  return cartesianToGeodetic(transformed.x, transformed.y, transformed.z, 6378137, 6356752.3141);
}

function geodeticToCartesian(lat, lon, height, a, b) {
  const e2 = 1 - (b * b) / (a * a);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const nu = a / Math.sqrt(1 - e2 * sinLat * sinLat);

  return {
    x: (nu + height) * cosLat * Math.cos(lon),
    y: (nu + height) * cosLat * Math.sin(lon),
    z: ((1 - e2) * nu + height) * sinLat
  };
}

function cartesianToGeodetic(x, y, z, a, b) {
  const e2 = 1 - (b * b) / (a * a);
  const p = Math.sqrt(x * x + y * y);
  let lat = Math.atan2(z, p * (1 - e2));
  let previousLat;

  do {
    previousLat = lat;
    const nu = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
    lat = Math.atan2(z + e2 * nu * Math.sin(lat), p);
  } while (Math.abs(lat - previousLat) > 1e-12);

  return {
    lat: radToDeg(lat),
    lon: radToDeg(Math.atan2(y, x))
  };
}

function degToRad(degrees) {
  return (degrees * Math.PI) / 180;
}

function radToDeg(radians) {
  return (radians * 180) / Math.PI;
}

function secondsToRadians(seconds) {
  return degToRad(seconds / 3600);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
