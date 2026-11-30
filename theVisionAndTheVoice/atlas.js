(() => {
  "use strict";
  const data = window.ARCHIVE;
  const main = document.querySelector("main");
  const icons = {
    book: '<path d="M3 5c3-1 6-.5 9 2 3-2.5 6-3 9-2v14c-3-1-6-.5-9 2-3-2.5-6-3-9-2zM12 7v14"/>',
    compass:
      '<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4z"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
    previous: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    next: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
    down: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>',
  };
  const icon = (id) =>
    `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[id] || ""}</svg>`;
  const e = (s = "") =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          "'": "&#39;",
          '"': "&quot;",
        })[c],
    );
  const url = (s = "") => (/^https?:\/\//i.test(s) ? e(s) : "#");
  const link = (title, href) =>
    `<a class="body-link" href="${url(href)}" target="_blank" rel="noopener">${e(title)}</a>`;
  const plate = (n) => `art/${String(n).padStart(2, "0")}`;
  const visions = data.visions,
    places = data.places,
    byNumber = new Map(visions.map((v) => [v.number, v])),
    byPlace = new Map(places.map((p) => [p.id, p]));
  const chronology = visions
    .flatMap((v) =>
      v.sessions.map((s, i) => ({
        ...s,
        number: v.number,
        code: v.code,
        index: i,
      })),
    )
    .sort((a, b) => a.order - b.order);
  const sitURL = (s) => `#journey/${s.number}/${s.index + 1}`;
  const entryURL = (v) => `#journey/${v.number}/1`;
  const sitsAt = (id) => chronology.filter((s) => s.placeId === id);
  function sittingLabel(v, s, compact = false) {
    if (s.related) return "Related working";
    if (v.sessions.some((entry) => entry.related)) return "Vision sitting";
    return `Sitting ${s.index + 1}${compact ? "" : " of " + v.sessions.length}`;
  }
  function sittingArtwork(v, s) {
    const overview = plate(v.number);
    return {
      src: s.plateSrc || overview + ".webp",
      thumb: s.plateThumb || s.plateSrc || overview + "-small.webp",
      alt: s.plateAlt || (s.plateSrc ? s.plateTitle || v.title : v.alt || v.art),
      title: s.plateTitle || v.title,
    };
  }
  let liveMap = null,
    featuredIndex = 0,
    previousScreen = "",
    selectedPlace = "aumale";
  const choose = (el, fn) => el?.addEventListener("change", fn);
  document
    .querySelectorAll("[data-icon]")
    .forEach((i) => (i.outerHTML = icon(i.dataset.icon)));
  const dlg = document.getElementById("plate-dialog");
  dlg.querySelector("button").onclick = () => dlg.close();
  dlg.addEventListener("click", (ev) => {
    if (ev.target === dlg) dlg.close();
  });
  function setPlateCaption(element, caption, note) {
    element.textContent = caption;
    if (note) {
      const explanation = document.createElement("span");
      explanation.className = "plate-note";
      explanation.textContent = note;
      element.append(explanation);
    }
  }
  function showDialogPlate(src, alt, caption, note) {
    const image = dlg.querySelector("img");
    image.src = src;
    image.alt = alt;
    setPlateCaption(dlg.querySelector("p"), caption, note);
    dlg.setAttribute("aria-label", caption);
  }
  function bindArtwork(v, plateTitle) {
    const figure = main.querySelector(".plate-fig");
    const button = figure.querySelector(".plate-large");
    const image = button.querySelector("img");
    const caption = `Aethyr ${v.number} · ${v.code}`;
    if (v.number !== 10) {
      button.onclick = () => {
        showDialogPlate(image.src, image.alt, `${caption} — ${plateTitle}`);
        dlg.showModal();
      };
      return;
    }

    const versions = [
      {
        title: "Neuburg faces Choronzon",
        edition: "Primary plate",
        src: plate(10) + ".webp",
        alt: v.alt || v.art,
        note: "In the account, Choronzon takes the forms of a woman, a holy man and a serpent in succession. This plate brings them together in one apparition.",
      },
      {
        title: "The figure in the sand",
        edition: "Original plate",
        src: plate(10) + "-original.webp",
        alt: "A seated scribe in a circle faces a figure made of swirling sand in a triangle on a desert plain.",
      },
    ];
    let current = 0;
    const makePicker = (group) => {
      const picker = document.createElement("fieldset");
      picker.className = "plate-switcher";
      picker.innerHTML = `<legend>Choose a ZAX plate</legend>${versions.map((art, index) => `<label><input type="radio" name="${group}" value="${index}">${e(art.title)}</label>`).join("")}`;
      picker.onchange = (event) => select(Number(event.target.value));
      return picker;
    };
    const readerPicker = makePicker("reader-plate");
    const dialogPicker = makePicker("dialog-plate");
    const figcaption = figure.querySelector("figcaption");
    figure.insertBefore(readerPicker, button);
    function select(index) {
      current = index;
      const art = versions[index];
      for (const picker of [readerPicker, dialogPicker]) {
        picker.querySelectorAll("input")[index].checked = true;
      }
      image.src = art.src;
      image.alt = art.alt;
      button.setAttribute("aria-label", `Enlarge ZAX artwork — ${art.title}`);
      setPlateCaption(figcaption, `${art.edition} · ${art.title} · Select to enlarge`, art.note);
      if (dlg.open) showDialogPlate(art.src, art.alt, `${caption} — ${art.title}`, art.note);
    }
    select(0);
    button.onclick = () => {
      const art = versions[current];
      dlg.append(dialogPicker);
      showDialogPlate(art.src, art.alt, `${caption} — ${art.title}`, art.note);
      dlg.showModal();
      dlg.addEventListener("close", () => dialogPicker.remove(), { once: true });
    };
  }
  function card(v) {
    const s = v.sessions[0];
    return `<a class="plate-card" href="${entryURL(v)}"><img src="${plate(v.number)}-small.webp" loading="lazy" alt="${e(v.alt || v.art)}"><div class="card-body"><span class="meta">Aethyr ${v.number} · ${e(v.code)}</span><h3>${e(v.title)}</h3><span class="sub">${icon("pin")}${e(s.shortPlace || s.place)}</span></div></a>`;
  }
  function heading(eyebrow, title, copy) {
    return `<div class="page-heading"><span class="overline">${e(eyebrow)}</span><h1>${e(title)}</h1><p>${e(copy)}</p></div>`;
  }
  const mapMarkup = () =>
    `<div class="map-grid"><div class="map-column"><div class="map-wrap"><div id="journey-map" class="map" aria-label="Interactive map of the recorded places"></div><div class="map-tools" aria-label="Map region"><button data-region="algeria">Algeria</button><button data-region="mexico">Mexico</button><button data-region="world">World</button></div><div class="map-legend"><i class="point-icon"></i>Named place <i class="point-icon hollow"></i>Approximate area</div></div></div><aside class="map-info" id="map-info"></aside></div>`;
  function mapDetail(id) {
    const p = byPlace.get(id);
    const sits = sitsAt(id);
    const box = document.querySelector("#map-info");
    if (!box || !p) return;
    box.innerHTML = `<label class="control-label" for="map-place">Map location</label><select id="map-place" class="select">${places.map((q) => `<option value="${e(q.id)}" ${p.id === q.id ? "selected" : ""}>${e(q.name)}</option>`).join("")}</select><span class="overline">${e(p.country)} · ${e(p.precision)}</span><p>${e(p.shortDescription || p.description)}</p><div class="map-sittings">${sits.map((s) => `<a href="${sitURL(s)}" title="${e([s.dateLabel, s.time, s.plateTitle].filter(Boolean).join(" · "))}">${e(s.code)}${byNumber.get(s.number).sessions.length > 1 ? " · " + (s.index + 1) : ""}</a>`).join("")}</div><a class="text-link" href="#place/${e(p.id)}">${icon("pin")} Place notes &amp; photograph</a>`;
    choose(box.querySelector("select"), (ev) =>
      liveMap.select(ev.target.value, true),
    );
  }
  function mountMap(id, focus = false, sessionIndex = -1) {
    const bar = document.createElement("div");
    bar.className = "timebar";
    bar.innerHTML = `<label class="control-label" for="map-time">${icon("clock")} Follow in time</label><select id="map-time" class="select" aria-label="Chronological step shown on the map">${chronology.map((s, i) => `<option value="${i}">${e(s.dateLabel)} · ${e(s.time)} · ${e(s.code)} · ${e(s.shortPlace || s.place)}</option>`).join("")}</select><div class="time-controls"><button type="button" class="smallbtn" data-time="-1" aria-label="Previous step on map">Previous</button><button type="button" class="smallbtn" data-time="1" aria-label="Next step on map">Next</button></div><a class="text-link open-sitting" href="#">Read vision</a>`;
    document.querySelector(".map-grid").after(bar);
    const select = bar.querySelector("select"),
      back = bar.querySelector('[data-time="-1"]'),
      forward = bar.querySelector('[data-time="1"]'),
      open = bar.querySelector(".open-sitting");
    let cursor = sessionIndex;
    function sync(place) {
      selectedPlace = place;
      mapDetail(place);
      if (!chronology[cursor] || chronology[cursor].placeId !== place)
        cursor = chronology.findIndex((s) => s.placeId === place);
      if (cursor < 0) {
        select.selectedIndex = -1;
        back.disabled = true;
        forward.disabled = true;
        open.hidden = true;
        return;
      }
      select.value = String(cursor);
      back.disabled = cursor === 0;
      forward.disabled = cursor === chronology.length - 1;
      open.hidden = false;
      open.href = sitURL(chronology[cursor]);
      document.querySelectorAll(".map-sittings a").forEach((a) => {
        a.classList.toggle(
          "selected",
          a.getAttribute("href") === open.getAttribute("href"),
        );
      });
    }
    function show(index) {
      if (index < 0 || index >= chronology.length) return;
      cursor = index;
      liveMap.select(chronology[index].placeId, true);
    }
    choose(select, (ev) => show(Number(ev.target.value)));
    back.onclick = () => show(cursor - 1);
    forward.onclick = () => show(cursor + 1);
    liveMap = window.buildAtlasMap({
      places,
      initial: id,
      focus,
      onSelect: sync,
    });
  }
  function bindFeaturedNavigation() {
    const image = main.querySelector("#featured-art");
    const nav = main.querySelector(".featured-nav");
    const readingLink = nav.querySelector(".featured-link");
    const number = nav.querySelector(".featured-number");
    const title = nav.querySelector(".featured-title");
    function move(direction) {
      featuredIndex = (featuredIndex + direction + visions.length) % visions.length;
      const v = visions[featuredIndex];
      image.alt = v.alt || v.art;
      image.src = plate(v.number) + ".webp";
      readingLink.href = entryURL(v);
      number.textContent = `Read Aethyr ${v.number}`;
      title.textContent = v.title;
    }
    for (const button of nav.querySelectorAll("[data-featured-step]")) {
      button.onclick = () => move(Number(button.dataset.featuredStep));
    }
    nav.onkeydown = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    };
  }
  function home(isMap) {
    const first = chronology[0];
    const featured = visions[featuredIndex];
    const featuredNav = `<nav class="featured-nav" aria-label="Featured Aethyrs">
      <button type="button" class="featured-step" data-featured-step="-1" aria-label="Previous featured Aethyr" aria-controls="featured-art">${icon("previous")}</button>
      <a class="featured-link" href="${entryURL(featured)}" aria-live="polite" aria-atomic="true"><span class="featured-number">Read Aethyr ${featured.number}</span> <span class="featured-title">${e(featured.title)}</span></a>
      <button type="button" class="featured-step" data-featured-step="1" aria-label="Next featured Aethyr" aria-controls="featured-art">${icon("next")}</button>
    </nav>`;
    main.innerHTML = `<section class="hero"><img id="featured-art" class="hero-art" src="${plate(featured.number)}.webp" alt="${e(featured.alt || featured.art)}" fetchpriority="high"><div class="wrap hero-inner"><div class="hero-copy"><div class="kicker">An illustrated atlas · Liber 418</div><h1>The Vision<br><em>and the Voice</em></h1><p>Follow Aleister Crowley’s thirty visionary encounters, from the first scryings in Mexico to the oases of Algeria.</p><div class="actions"><a class="btn" href="${sitURL(first)}">${icon("compass")} Begin the journey</a><a class="outline" href="#map">${icon("map")} Explore the map</a></div></div>${featuredNav}</div></section><div class="region-strip"><div class="wrap strip-inner"><span>${icon("eye")} <b>30</b> Aethyrs</span><span>${icon("calendar")} 1900 – 1909</span><span>${icon("pin")} Mexico &amp; Algeria</span><span>${icon("book")} Aleister Crowley</span></div></div><section class="wrap section" id="atlas-map-section"><div class="sectionhead"><div><span class="overline">Geography</span><h2>The journey map</h2><p>Select a place to find the visions recorded there.</p></div><a class="text-link" href="#places">${icon("pin")} All places</a></div>${mapMarkup()}</section><section class="wrap section"><div class="sectionhead"><div><span class="overline">Illustrated plates</span><h2>Visions from the record</h2></div><a class="text-link" href="#aethyrs">${icon("grid")} All 30 Aethyrs</a></div><div class="home-grid">${[30, 24, 10].map((n) => card(byNumber.get(n))).join("")}</div></section>`;
    bindFeaturedNavigation();
    mountMap(byPlace.has(selectedPlace) ? selectedPlace : places[0].id);
    if (isMap)
      requestAnimationFrame(() =>
        document
          .getElementById("atlas-map-section")
          .scrollIntoView({ behavior: "instant" }),
      );
  }
  function gallery() {
    main.innerHTML = `<div class="wrap gap-b">${heading("The book in plates", "The thirty Aethyrs", "Browse in the book’s order, from TEX to LIL. Each plate opens the record, its location and a reading of the experience.")}<div class="filters"><input class="search" id="find-vision" type="search" placeholder="Find a name, place or motif" aria-label="Find an Aethyr"><select id="region-filter" class="select" aria-label="Filter by country"><option>All countries</option><option>Mexico</option><option>Algeria</option></select><span class="resultcount" aria-live="polite"></span></div><div class="catalog"></div></div>`;
    const input = document.getElementById("find-vision"),
      select = document.getElementById("region-filter");
    function filter() {
      const q = input.value.trim().toLowerCase(),
        list = visions.filter(
          (v) =>
            (select.selectedIndex === 0 ||
              v.sessions.some(
                (s) => byPlace.get(s.placeId).country === select.value,
              )) &&
            [
              v.code,
              v.number,
              v.title,
              ...v.events,
              ...v.sessions.map((s) => s.place),
            ]
              .join(" ")
              .toLowerCase()
              .includes(q),
        );
      main.querySelector(".catalog").innerHTML =
        list.map(card).join("") ||
        '<p class="emptystate">No Aethyrs match this search.</p>';
      main.querySelector(".resultcount").textContent =
        list.length + " of 30 Aethyrs";
    }
    input.oninput = filter;
    select.onchange = filter;
    filter();
  }
  function sittingPlatePicker(v, active) {
    const links = chronology.filter((s) => s.number === v.number).map((s) => {
      const art = sittingArtwork(v, s);
      const label = sittingLabel(v, s, true);
      const detail = [label, art.title, s.dateLabel, s.time].join(" · ");
      return `<a class="sitting-plate" href="${sitURL(s)}"${s.index === active ? ' aria-current="step"' : ""} aria-label="${e(detail)}" title="${e(detail)}"><img src="${e(art.thumb)}" alt="" loading="lazy"><span>${e(label)}</span></a>`;
    });
    return `<nav class="sitting-plates" aria-label="Sittings in ${e(v.code)}"><span class="control-label">Sittings in ${e(v.code)}</span><div class="sitting-plate-list">${links.join("")}</div></nav>`;
  }
  function reading(n, i) {
    const v = byNumber.get(n);
    if (!v || !v.sessions[i]) return missing();
    const s = chronology.find((x) => x.number === n && x.index === i),
      idx = chronology.indexOf(s),
      p = byPlace.get(s.placeId);
    const art = sittingArtwork(v, s);
    const sessionLabel = v.sessions.length > 1 ? sittingLabel(v, s) : "";
    const hasSittingPlate = Boolean(s.plateSrc || s.plateTitle);
    const plateTitle = hasSittingPlate && sessionLabel ? `${sessionLabel} · ${art.title}` : art.title;
    const caption = hasSittingPlate ? plateTitle : `Interpretive plate · Aethyr ${n}, ${v.code}`;
    const figure = `<figure class="plate-fig"><button class="plate-large" aria-label="Enlarge ${e(v.code)} artwork${hasSittingPlate ? " — " + e(plateTitle) : ""}"><img src="${e(art.src)}" alt="${e(art.alt)}"></button><figcaption>${e(caption)} · Select to enlarge</figcaption></figure>`;
    const artColumn = sessionLabel ? `<div>${figure}${sittingPlatePicker(v, i)}</div>` : figure;
    function step(j, label) {
      return j < 0 || j >= chronology.length
        ? `<button class="smallbtn" disabled>${label}</button>`
        : `<a class="smallbtn" href="${sitURL(chronology[j])}">${label}</a>`;
    }
    main.innerHTML = `<article class="wrap section"><div class="reader-top"><span class="overline">Chronological journey · ${idx + 1} of ${chronology.length}</span><div class="reader-nav">${step(idx - 1, "Previous step")}${step(idx + 1, "Next step")}</div></div><div class="reader-title"><span class="meta">Aethyr ${n} · ${e(v.code)}${sessionLabel ? " · " + e(sessionLabel) : ""}</span><h1>${e(v.title)}</h1></div><div class="factline"><span>${icon("calendar")}${e(s.dateLabel)}</span><span>${icon("clock")}${e(s.time)}</span><span>${icon("pin")}<a href="#place/${e(s.placeId)}">${e(s.place)}</a></span></div>${v.sessions.length > 1 ? `<div class="session-note"><strong>${s.related ? "Related working" : "This sitting"}</strong> ${e(s.eventText)}</div>` : ""}<div class="reader-grid">${artColumn}<div class="reader-text"><h2>${v.sessions.length > 1 ? "Across the vision" : "In the vision"}</h2>${v.events.map((t) => `<p>${e(t)}</p>`).join("")}<p class="reading"><b>Experiential reading</b>${e(v.phenomenology)}</p>${link("Read the primary text", v.source)}</div></div><div class="sectionhead"><div><span class="overline">The recorded place</span><h2>${e(p.name)}</h2></div></div>${mapMarkup()}<div class="detailsbox"><details${s.sourceNote || v.note ? " open" : ""}><summary>Dating and location evidence</summary>${[
      s.sourceNote,
      v.note,
      p.evidence,
    ]
      .filter(Boolean)
      .map((t) => `<p>${e(t)}</p>`)
      .join(
        "",
      )}<p>${link("1911 facsimile · p. " + s.sourcePage, s.sourceUrl)} · ${link("Later transcription", v.source)} · <a class="body-link" href="#sources">Compare editions</a></p></details><details id="timeline"><summary>Jump to a date in the chronology</summary><label for="time-jump" class="sr">Select a sitting</label><select id="time-jump" class="select">${chronology.map((t, j) => `<option ${j === idx ? "selected" : ""} value="${sitURL(t)}">${e(t.dateLabel)} · ${e(t.time)} · ${e(t.code)} · ${e(t.shortPlace || t.place)}</option>`).join("")}</select></details></div></article>`;
    bindArtwork(v, plateTitle);
    choose(
      main.querySelector("#time-jump"),
      (ev) => (location.hash = ev.target.value),
    );
    mountMap(s.placeId, true, idx);
  }
  function photoCaption(p) {
    let a = p.photo;
    return `${e(a.caption)} ${e(a.credit)}${a.license ? " · " + e(a.license) : ""}${a.url ? " · " + link("Photo record", a.url) : ""}${a.licenseUrl ? " · " + link("Licence", a.licenseUrl) : ""}`;
  }
  function placeIndex() {
    main.innerHTML = `<div class="wrap gap-b">${heading("Geographical index", "Places on the journey", "Explore the towns, mountain workings and stretches of road named in the record. Each place note explains how its position was assigned.")}<div class="catalog place-cards">${places.map((p) => `<a class="plate-card" href="#place/${e(p.id)}">${p.photo ? `<img src="${e(p.photo.path)}" alt="${e(p.photo.caption)}" loading="lazy">` : ""}<div class="card-body"><span class="meta">${e(p.country)} · ${e(p.precision)}</span><h3>${e(p.name)}</h3><p>${e(p.shortDescription || p.description)}</p></div></a>`).join("")}</div></div>`;
  }
  function placeSittingCard(s) {
    const v = byNumber.get(s.number);
    const art = sittingArtwork(v, s);
    const label = v.sessions.length > 1 ? " · " + sittingLabel(v, s) : "";
    return `<a class="place-entry panel" href="${sitURL(s)}"><img src="${e(art.thumb)}" loading="lazy" alt="${e(s.plateAlt || "")}"><div><span class="meta">${e(v.code)} · ${e(s.dateLabel)}</span><h3>${e(art.title)}</h3><span class="sub">${e(s.time + label)}</span><p>${e(s.eventText || v.events[0])}</p></div></a>`;
  }
  function placeView(id) {
    const p = byPlace.get(id);
    if (!p) return missing();
    const sits = sitsAt(id);
    main.innerHTML = `<div class="wrap gap-b">${heading(p.country + " · " + p.precision, p.name, p.historic || "")}<div class="place-grid">${p.photo ? `<figure class="photo-fig"><img src="${e(p.photo.path)}" alt="${e(p.photo.caption)}"><figcaption>${photoCaption(p)}</figcaption></figure>` : ""}<div class="place-text"><h2>The setting</h2><p>${e(p.description)}</p><h2>Locating the record</h2><p>${e(p.evidence)}</p><p>${p.sources.map((s) => link(s.title, s.url)).join(" · ")}</p></div></div><div class="sectionhead"><div><span class="overline">Chronology</span><h2>Sittings at this place</h2></div></div><div class="place-sittings">${sits.map(placeSittingCard).join("")}</div><h2 class="section-title">On the map</h2>${mapMarkup()}</div>`;
    mountMap(id, true);
  }
  function concordance() {
    return `<details class="concordance"><summary>Open the sitting-by-sitting register</summary><div class="table-scroll"><table><thead><tr><th>Aethyr</th><th>Recorded date and time</th><th>Place in the record</th><th>Textual evidence</th></tr></thead><tbody>${chronology.map((s) => `<tr><td><a class="body-link" href="${sitURL(s)}">${s.number} · ${e(s.code)}${s.related ? " (related working)" : ""}</a></td><td>${e(s.dateLabel)}<br>${e(s.time)}</td><td>${e(s.place)}</td><td>${s.sourceNote ? e(s.sourceNote) + " " : ""}${link("1911 facsimile · p. " + s.sourcePage, s.sourceUrl)}</td></tr>`).join("")}</tbody></table></div></details>`;
  }
  function sources() {
    main.innerHTML = `<div class="wrap gap-b">${heading("Editorial notes", "Sources and field guide", "The atlas follows the thirty Aethyrs of Liber 418. The earliest printed record, later editorial colophons and modern place identifications contribute different kinds of evidence.")}<div class="actions"><a class="btn" href="downloads/vision-and-voice.pdf" target="_blank" rel="noopener">${icon("book")} Read the field guide</a><a class="outline" href="downloads/vision-and-voice.docx" download>${icon("down")} Download Word guide</a></div><h2 class="section-title">Comparing the records</h2><div class="reader-text">${data.notes.map((t) => `<p>${e(t)}</p>`).join("")}</div>${concordance()}<div class="source-list">${data.sources.map((s) => `<article class="source-block panel"><h2>${e(s.title)}</h2><p>${e(s.note || "")}</p>${link("Open source", s.url)}</article>`).join("")}</div><h2 class="section-title">How the visions were recorded</h2><div class="reader-text"><p>In the Enochian system an Aethyr is a realm approached through a particular call. Crowley began with the thirtieth in Mexico. In Algeria he gazed into a stone and spoke what he saw and heard while the poet Victor Neuburg took it down. The place names on this map locate those working sessions. Temples, cities and gardens seen inside the visions belong to the illustrated accounts.</p><p>${link("Crowley’s account of the method", "https://www.bibliotecapleyades.net/crowley/vision_voice/aetyr_intro.htm")} · ${link("Alex Owen on the Algerian journey", "https://press.uchicago.edu/Misc/Chicago/642011.htm")}</p></div><h2 class="section-title">Reading the plates</h2><div class="reader-text"><p>Crowley describes ritual scrying. The illustrations for the thirty Aethyrs borrow nested patterns, sudden changes of scale and the felt presence of figures from modern first-person DMT reports. That comparison is an artistic interpretation. The event summaries follow the words of the historical record.</p><p>${link("Interview study of DMT experiences", "https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.720717/full")} · <a class="body-link" href="art/plate-prompts.txt">ImageGen plate prompts</a></p></div><h2 class="section-title">Geography and photographs</h2><div class="reader-text"><p>The map groups encounters by recorded locality. Its solid markers identify named settlements or features. Open markers stand for areas, routes and proposed identifications. Lines between named Algerian towns show their sequence. Select any marker to read its location evidence and photographic credit.</p><p>Regional relief is shaded and recoloured from Mapzen elevation tiles. Mexican relief comes from INEGI (Continental Relief, 2016). Global SRTM and GMTED2010 data are courtesy of the U.S. Geological Survey, and ETOPO1 comes from NOAA. Country outlines come from Natural Earth. Leaflet handles panning, zooming and selection. ${link("Mapzen terrain attribution", "https://github.com/tilezen/joerd/blob/master/docs/attribution.md")} · ${link("Natural Earth", "https://www.naturalearthdata.com/")} · ${link("Leaflet", "https://leafletjs.com/")}</p><p>Photographs have been resized and converted to WebP. Index thumbnails crop the frame. Each photograph retains its stated licence. Credits and original files are linked in the <a class="body-link" href="#places">place index</a>. The date and caption on each photograph identify its relationship to the journey.</p></div></div>`;
  }
  function missing() {
    main.innerHTML = `<div class="wrap section"><h1>Entry unavailable</h1><a class="body-link" href="#aethyrs">Open the Aethyr index</a></div>`;
  }
  function route() {
    if (dlg.open) dlg.close();
    if (liveMap) {
      liveMap.destroy();
      liveMap = null;
    }
    const [key = "home", id, num] = location.hash.replace(/^#/, "").split("/"),
      view = key || "home";
    main.setAttribute("aria-busy", "true");
    if (view === "home" || view === "map") home(view === "map");
    else if (view === "journey") reading(Number(id), Number(num || 1) - 1);
    else if (view === "aethyrs") gallery();
    else if (view === "places") placeIndex();
    else if (view === "place") placeView(id);
    else if (view === "sources") sources();
    else missing();
    const navName =
      { map: "home", journey: "aethyrs", place: "places" }[view] || view;
    document.querySelectorAll("[data-nav]").forEach((a) => {
      if (a.dataset.nav === navName) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title =
      (main
        .querySelector("h1")
        ?.textContent.replace("Visionand", "Vision and") ||
        "The Vision and the Voice") + " · Aethyr Atlas";
    if (view !== "map") window.scrollTo({ top: 0, behavior: "instant" });
    if (previousScreen) main.focus({ preventScroll: true });
    previousScreen = view;
    main.removeAttribute("aria-busy");
  }
  window.addEventListener("hashchange", route);
  route();
})();



