window.buildAtlasMap = ({ places, initial, focus, onSelect }) => {
  const byId = new Map(places.map((p) => [p.id, p])),
    markers = new Map(),
    buttons = [...document.querySelectorAll("[data-region]")];
  const L = window.L,
    map = L.map("journey-map", {
      scrollWheelZoom: false,
      zoomControl: false,
      zoomSnap: 0.25,
      minZoom: 1,
      maxZoom: 13,
      worldCopyJump: false,
      maxBounds: [
        [-83, -230],
        [84, 220],
      ],
      preferCanvas: false,
    });
  L.control.zoom({ position: "topright" }).addTo(map);
  map.attributionControl.setPrefix(
    '<a href="https://leafletjs.com/">Leaflet</a>',
  );
  map.attributionControl.addAttribution(
    '<a href="https://www.naturalearthdata.com/">Natural Earth</a> · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen terrain</a>',
  );
  const geo = (p) => [p.lat, p.lon];
  map.createPane("atlasBase").style.zIndex = "280";
  map.createPane("atlasRelief").style.zIndex = "300";
  L.geoJSON(window.ATLAS_WORLD, {
    pane: "atlasBase",
    interactive: false,
    style: {
      color: "#8e7496",
      weight: 0.65,
      fillColor: "#3d2e49",
      fillOpacity: 0.94,
    },
  }).addTo(map);
  for (const [id, bounds] of Object.entries(window.ATLAS_RELIEF)) {
    L.imageOverlay("map/" + id + ".webp?v=2", bounds, {
      pane: "atlasRelief",
      interactive: false,
      opacity: 1,
    }).addTo(map);
  }
  const routeIds = [
    "aumale",
    "sidi-aissa",
    "ain-hadjel",
    "bou-saada",
    "ben-srour",
    "tolga",
    "biskra",
  ];
  const line = routeIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map(geo);
  if (line.length > 1)
    L.polyline(line, {
      interactive: false,
      color: "#f3ce80",
      weight: 2.2,
      opacity: 0.95,
      dashArray: "4 6",
    }).addTo(map);
  const grain = [];
  for (let lon = -150; lon < 90; lon += 10)
    grain.push([
      [-70, lon],
      [75, lon],
    ]);
  for (let lat = -50; lat < 80; lat += 10)
    grain.push([
      [lat, -165],
      [lat, 98],
    ]);
  L.polyline(grain, {
    color: "#b09bb4",
    weight: 0.5,
    opacity: 0.18,
    interactive: false,
  }).addTo(map);
  const labels = L.layerGroup().addTo(map);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  function label(y, x, name, cls = "") {
    L.marker([y, x], {
      icon: L.divIcon({
        className: "map-label " + cls,
        html: esc(name),
        iconSize: [140, 18],
        iconAnchor: [0, 9],
      }),
      interactive: false,
      keyboard: false,
    }).addTo(labels);
  }
  const landmarkLabels = {
    aumale: "Aumale",
    "sidi-aissa": "Sidi Aïssa",
    "ain-hadjel": "Aïn el Hadjel",
    "bou-saada": "Bou Saâda",
    "ben-srour": "Ben S’rour",
    tolga: "Tolga",
    biskra: "Biskra",
  };
  function refreshLabels() {
    const z = map.getZoom();
    map.getPane("atlasRelief").style.opacity = String(
      Math.max(0, Math.min(1, z - 3.5)),
    );
    labels.clearLayers();
    if (z < 5) {
      label(27, -110, "MEXICO", "country");
      label(27, 0, "ALGERIA", "country");
      label(30, -54, "Atlantic Ocean");
      return;
    }
    if (z <= 8.25) {
      label(35.74, 4.62, "HODNA BASIN", "country");
      label(34.3, 3.2, "SAHARAN ATLAS", "country");
      label(36.92, 3.4, "Mediterranean Sea");
    }
    for (const [id, name] of Object.entries(landmarkLabels)) {
      const p = byId.get(id);
      if (!p || (z < 7.3 && ["ain-hadjel", "tolga"].includes(id))) continue;
      const point = map.latLngToContainerPoint(geo(p));
      const pos = map.containerPointToLatLng([
        point.x + 9,
        point.y + (id === "tolga" ? 13 : -6),
      ]);
      label(pos.lat, pos.lng, name);
    }
    if (z <= 7) label(26.5, -105, "MEXICO", "country");
  }
  const algerian = places.filter((p) => p.country === "Algeria");
  const regionalBounds = L.latLngBounds(algerian.map(geo));
  let halo, selectedId;
  function setButtons(which) {
    buttons.forEach((b) => {
      const on = b.dataset.region === which;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  function setRegion(which) {
    if (which === "algeria")
      map.fitBounds(regionalBounds, {
        paddingTopLeft: [36, 43],
        paddingBottomRight: [46, 35],
        maxZoom: 8.25,
        animate: false,
      });
    else if (which === "mexico")
      map.fitBounds(
        [
          [14.6, -116.2],
          [31.9, -87.1],
        ],
        { padding: [20, 25], animate: false },
      );
    else
      map.fitBounds(
        [
          [12, -119],
          [48, 13],
        ],
        { padding: [18, 32], animate: false },
      );
    setButtons(which);
    refreshLabels();
  }
  const approx = (p) => p.approximate;
  function markIcon(p, selected) {
    return L.divIcon({
      className: "atlas-site-marker",
      html: `<span class="site-dot ${approx(p) ? "area" : ""} ${selected ? "selected" : ""}"></span>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
  }
  function pickPlace(p, m) {
    select(p.id, false);
    const anchor = map.latLngToContainerPoint(geo(p));
    const neighbors = places.filter(
      (q) => map.latLngToContainerPoint(geo(q)).distanceTo(anchor) < 15,
    );
    if (neighbors.length < 2) return;
    const card = document.createElement("div");
    card.className = "map-cluster";
    const title = document.createElement("strong");
    title.textContent = "Places in this area";
    card.append(title);
    for (const q of neighbors) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = q.name;
      b.onclick = () => {
        map.closePopup();
        select(q.id, true);
      };
      card.append(b);
    }
    L.popup({ className: "atlas-popup", maxWidth: 250 })
      .setLatLng(m.getLatLng())
      .setContent(card)
      .openOn(map);
  }
  for (const p of places) {
    const m = L.marker(geo(p), {
      icon: markIcon(p, false),
      alt: p.name,
      title: p.name,
      keyboard: true,
      riseOnHover: true,
      zIndexOffset: approx(p) ? 0 : 15,
    }).addTo(map);
    m.bindTooltip(esc(p.name), {
      direction: "top",
      offset: [0, -7],
      className: "atlas-tip",
    });
    m.on("click", () => pickPlace(p, m));
    markers.set(p.id, m);
  }
  function select(id, move) {
    const p = byId.get(id);
    if (!p) return;
    if (selectedId && markers.has(selectedId)) {
      markers.get(selectedId).setIcon(markIcon(byId.get(selectedId), false));
      markers
        .get(selectedId)
        .setZIndexOffset(approx(byId.get(selectedId)) ? 0 : 15);
    }
    if (halo) {
      map.removeLayer(halo);
      halo = null;
    }
    selectedId = id;
    const m = markers.get(id);
    m.setIcon(markIcon(p, true)).setZIndexOffset(80);
    if (p.country === "Mexico") {
      const country = window.ATLAS_WORLD.features.find(
        (f) => f.properties.name === "Mexico",
      );
      if (country)
        halo = L.geoJSON(country, {
          interactive: false,
          style: {
            color: "#f0ce88",
            opacity: 0.85,
            weight: 1.6,
            dashArray: "5 5",
            fillColor: "#ad86bc",
            fillOpacity: 0.10,
          },
        }).addTo(map);
    } else if (p.bounds) {
      halo = L.rectangle(p.bounds, {
        interactive: false,
        color: "#d9b878",
        weight: 1,
        dashArray: "4 5",
        fillOpacity: 0.045,
      }).addTo(map);
    }
    if (move) {
      if (p.country === "Mexico") setRegion("mexico");
      else if (p.bounds) {
        map.fitBounds(p.bounds, {
          padding: [38, 35],
          maxZoom: 10,
          animate: false,
        });
        setButtons("algeria");
      } else {
        map.setView(geo(p), 9, { animate: false });
        setButtons("algeria");
      }
      refreshLabels();
    }
    onSelect(id);
  }
  buttons.forEach((b) => {
    b.onclick = () => {
      const name = b.dataset.region;
      const p = byId.get(selectedId);
      if (name === "mexico" && p?.country !== "Mexico")
        select(places.find((q) => q.country === "Mexico").id, false);
      if (name === "algeria" && p?.country !== "Algeria")
        select(byId.has("aumale") ? "aumale" : algerian[0].id, false);
      setRegion(name);
    };
  });
  map.on("zoomend", refreshLabels);
  setRegion(byId.get(initial)?.country === "Mexico" ? "mexico" : "algeria");
  select(initial, focus);
  const obs = new ResizeObserver(() => {
    map.invalidateSize();
  });
  obs.observe(document.getElementById("journey-map"));
  return {
    select,
    destroy() {
      obs.disconnect();
      map.remove();
    },
  };
};
