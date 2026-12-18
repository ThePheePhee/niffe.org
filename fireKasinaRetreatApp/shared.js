import { aucklandEpoch } from "./time.js?v=5b0cbcc839cc";
import { renderHouseDisplay } from "./house-display.js?v=5b0cbcc839cc";
import { openOutingNote, outingName } from "./outing-note.js?v=5b0cbcc839cc";
import { dutyAlert } from "./duty-alert.js?v=5b0cbcc839cc";
import { choreBalance } from "./chore-balance.js?v=5b0cbcc839cc";
const escapeText = (value2) => String(value2 != null ? value2 : "").replace(
  /[&<>"']/g,
  (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]
);
const paths = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  meal: '<path d="M5 3v6c0 3 5 3 5 0V3M7.5 3v18M18 21V3c-3 2-4 6-4 10h4"/>',
  house: '<path d="m3 10 9-7 9 7M5 9v11h14V9M10 20v-7h4v7"/>',
  bell: '<path d="M4 17h16c-2-2-2-4-2-7a6 6 0 0 0-12 0c0 3 0 5-2 7Zm6 3a2.5 2.5 0 0 0 4 0"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M15 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v1"/>',
  paw: '<path d="M6.5 15.5c1.5-1 2.2-4 5.5-4s4 3 5.5 4c2.5 2 .8 5-1.6 4.4-2.9-.9-4.9-.9-7.8 0-2.4.6-4.1-2.4-1.6-4.4Z"/><ellipse cx="5" cy="10" rx="1.5" ry="2"/><ellipse cx="10" cy="6" rx="1.4" ry="2"/><ellipse cx="15" cy="6" rx="1.4" ry="2"/><ellipse cx="20" cy="10" rx="1.5" ry="2"/>',
  basket: '<path d="M3 10h18l-2 10H5L3 10Zm4 0 4-7m6 7-4-7M9 13v4m6-4v4"/>',
  alert: '<path d="m12 3 10 17H2L12 3Zm0 6v5m0 3v.1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  thumb: '<path d="M7 10H3v11h4zm0 0 5-8c2 0 3 1 2.5 3.5L14 9h5a2 2 0 0 1 2 2.4l-1.5 7.5A2.6 2.6 0 0 1 17 21H7"/>',
  comment: '<path d="M7 18H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 4z"/>',
  edit: '<path d="m14 5 5 5M4 20l5-1L21 7l-4-4L5 15l-1 5Z"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M7 6l1 15h8l1-15M10 9v8m4-8v8"/>',
  settings: '<path d="M3 6h11m4 0h3M3 12h3m4 0h11M3 18h9m4 0h5"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>'
};
function icon(name) {
  return `<svg aria-hidden="true" class="rt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ""}</svg>`;
}
const h = escapeText;
const data = (key, value2) => ` data-${key}="${h(value2)}"`;
function action(label, name, options = {}) {
  return `<button type="button" class="btn ${options.cls || ""}" data-action="${name}"${options.id == null ? "" : data("id", options.id)}${options.extra || ""}>${options.icon ? icon(options.icon) : ""}${h(label)}</button>`;
}
function iconAction(label, name, id, symbol) {
  return `<button type="button" class="rt-icon-btn" aria-label="${h(label)}" title="${h(label)}" data-action="${name}"${data("id", id)}>${icon(symbol)}</button>`;
}
const dateFmt = (local, options) => {
  if (!local) return "";
  const date = /* @__PURE__ */ new Date(`${local.length === 10 ? local + "T12:00" : local.slice(0, 16)}:00Z`);
  return Number.isNaN(+date) ? "" : new Intl.DateTimeFormat("en-NZ", { timeZone: "UTC", ...options }).format(date);
};
const dayLabel = (value2) => dateFmt(value2, { weekday: "short", day: "numeric", month: "short" });
const fullDay = (value2) => dateFmt(value2, { weekday: "long", day: "numeric", month: "long" });
function clock(value2) {
  return (value2 == null ? void 0 : value2.includes("T")) ? value2.slice(11, 16) : value2 || "";
}
const when = (value2) => value2 ? `${dayLabel(value2)} \xB7 ${clock(value2)}` : "\u2014";
function elapsed(at, now) {
  if (!at || !now) return "";
  const min = Math.max(0, Math.round((aucklandEpoch(now) - aucklandEpoch(at)) / 6e4));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const hour = Math.floor(min / 60), rem = min % 60;
  if (hour < 24) return `${hour} h${rem ? " " + rem + " min" : ""} ago`;
  const days = Math.floor(hour / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
const heading = (title, kicker, actions = "") => `<header class="rt-header"><div><p class="eyebrow rt-kicker">${h(kicker)}</p><h1>${h(title)}</h1></div>${actions ? `<div class="rt-actions">${actions}</div>` : ""}</header>`;
const section = (title, content, extra = "", cls = "") => `<section class="rt-section ${cls}"><div class="rt-section-head"><h2>${h(title)}</h2>${extra}</div>${content}</section>`;
const empty = (text) => `<p class="rt-empty">${h(text)}</p>`;
const field = (label, content) => `<label class="field"><span>${h(label)}</span>${content}</label>`;
function input(name, type, value2, extra = "") {
  return `<input name="${name}" type="${type}" value="${h(value2)}" ${extra}>`;
}
function textarea(name, value2, max = 2e3) {
  return `<textarea rows="3" maxlength="${max}" name="${name}">${h(value2)}</textarea>`;
}
const select = (name, choices, value2) => `<select name="${name}">${choices.map(([k, v]) => `<option value="${h(k)}" ${k === value2 ? "selected" : ""}>${h(v)}</option>`).join("")}</select>`;
const save = (label = "Save", second = "") => `<div class="rt-form-footer">${second}<button class="btn primary" type="submit">${h(label)}</button></div>`;
function value(form, name) {
  var _a, _b;
  return ((_b = (_a = form.elements.namedItem(name)) == null ? void 0 : _a.value) == null ? void 0 : _b.trim()) || "";
}
const stateLabel = (status) => ({ in: "In", out: "Out", unknown: "Unknown" })[status] || "Unknown";
const isUpcomingDuty = (d, state) => d.date > state.today || d.date === state.today && (!d.time || d.time >= clock(state.now));
function safeLocation(location2) {
  if (!location2) return "";
  try {
    const url = new URL(location2);
    if (["https:", "http:"].includes(url.protocol))
      return `<a href="${h(url.href)}" target="_blank" rel="noopener noreferrer">${h(location2)}</a>`;
  } catch {
  }
  return h(location2);
}
let calendarFilter = "upcoming", currentUser;
function gapsBox(gaps) {
  if (!(gaps == null ? void 0 : gaps.length)) return "";
  const count = gaps.reduce((total, duty) => total + duty.missing.length, 0);
  const first = gaps[0];
  const details = [dayLabel(first.date), first.time, first.name, first.missing.join(", ")].filter(Boolean).map(h).join(" \xB7 ");
  const controls = action("View gaps", "gaps", { cls: "rt-quiet" }) + action("Preview alert", "gap-preview", { icon: "bell" });
  return `<div class="rt-gap"><span class="rt-gap-symbol">${icon("alert")}</span><div><strong>${count} open ${count === 1 ? "duty" : "duties"}</strong><small class="rt-gap-window">Next 3 days</small><p>${details}</p></div><div class="rt-gap-controls">${controls}</div></div>`;
}
function gapPreview(ctx) {
  var _a;
  const gaps = ctx.state.gaps;
  if (!gaps.length) return ctx.toast("All upcoming duties are assigned.");
  const list = gaps.length > 1 ? field("Open duty", select("gap", gaps.map((gap2) => [
    gap2.id,
    [dayLabel(gap2.date), gap2.time, gap2.name].filter(Boolean).join(" \xB7 ")
  ]), gaps[0].id)) : "";
  const form = modal(
    ctx,
    "Duty alert preview",
    list + `<div class="rt-alert-preview"><span class="rt-alert-source">${icon("bell")} Fire Kasina</span>
      <span class="rt-alert-type">Test notification</span><p data-alert-headline></p><small data-alert-when></small></div>
      <p class="rt-form-help" data-delivery-status role="status">${ctx.state.sample ? "Test retreat \xB7 In-app preview only." : "In-app preview"}</p>
      <div class="rt-form-footer"><button type="button" class="btn" data-device-test hidden>Send to this device</button>
      <button class="btn primary" type="submit">View duty gaps</button></div>`,
    () => {
      calendarFilter = "gaps";
      location.hash = "calendar/gaps";
    }
  );
  let gap = gaps[0];
  const status = form.querySelector("[data-delivery-status]");
  const send = form.querySelector("[data-device-test]");
  const update = () => {
    gap = gaps.find((entry) => {
      var _a2;
      return entry.id === ((_a2 = form.elements.gap) == null ? void 0 : _a2.value);
    }) || gaps[0];
    const msg = dutyAlert(gap);
    form.querySelector("[data-alert-headline]").textContent = msg.headline;
    form.querySelector("[data-alert-when]").textContent = msg.when;
  };
  (_a = form.elements.gap) == null ? void 0 : _a.addEventListener("change", update);
  update();
  if (ctx.state.sample) return;
  ctx.api("/api/push").then((device) => {
    if (!form.isConnected) return;
    if (!device.configured) status.textContent = "In-app preview \xB7 Device delivery needs configuration.";
    else if (!device.binding) status.textContent = "Enable this device in Settings to send a test.";
    else {
      status.textContent = "Send a test only to this device.";
      send.hidden = false;
    }
  }).catch(() => {
    status.textContent = "In-app preview \xB7 Reconnect to check device delivery.";
  });
  send.addEventListener("click", async () => {
    send.disabled = true;
    try {
      await ctx.api("/api/push/test", { method: "POST", body: { duty: gap.id } });
      status.textContent = "Test notification queued for this device.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      send.disabled = false;
    }
  });
}
function mealPanel(meal, state, admin) {
  var _a;
  const cleaning = state.duties.filter((d) => d.kind === "house" && !d.cancelled && d.date === state.today).map((d) => `<div class="rt-simple-row">Today\u2019s house cleaning <strong>${h(d.cleaner || "Unassigned")}</strong>${iconAction("Edit house cleaning", "duty", d.id, "edit")}</div>`).join("");
  const label = `<div class="rt-meal-label">${icon("meal")}<span>Next meal</span></div>`;
  if (!meal)
    return `<div class="rt-meal rt-meal-empty">${label}<h2>No meal scheduled</h2>${admin && !((_a = state.settings) == null ? void 0 : _a.startDate) ? action("Set retreat dates", "settings", { cls: "rt-inset-btn" }) : ""}${cleaning}</div>`;
  const date = meal.date === state.today ? "" : "<p>" + h(dayLabel(meal.date)) + "</p>";
  return `<div class="rt-meal">${label}<div class="rt-meal-main"><div><h2>${h(meal.name)}</h2>${date}</div><div class="rt-meal-time">${h(meal.time)}</div></div><div class="rt-meal-foot"><span>Cook <strong>${h(meal.cook || "Unassigned")}</strong></span><span>Meal cleaner <strong>${h(meal.cleaner || "Unassigned")}</strong></span>${iconAction("Edit " + meal.name, "duty", meal.id, "edit")}</div>${cleaning}</div>`;
}
function ownPresence(me, note) {
  const controls = ["in", "out"].map((s) => action(s === "in" ? "I\u2019m in" : "I\u2019m out", "self-status", {
    id: s,
    cls: me.status === s ? "is-active" : "",
    extra: ` aria-pressed="${me.status === s}"`
  })).join("");
  const edit = me.status === "out" ? action(note ? "Edit note" : "Add note", "presence", { id: me.name, cls: "rt-quiet" }) : "";
  return `<div class="rt-your-status"><div class="rt-segments" role="group" aria-label="Your presence">${controls}</div>${edit}</div>`;
}
function presencePanel(state, user) {
  const me = state.people.find((person) => person.name === user);
  const rows = [...me ? [me] : [], ...state.people.filter((person) => person !== me), state.raboon].map((person) => {
    const note = person.status === "out" && !state.presenceUnavailable ? person.note : "";
    const detail = [note, person.changedAt && when(person.changedAt)].filter(Boolean).join(" \xB7 ");
    const edit = person === state.raboon || user === "Niffe" && person !== me ? iconAction("Update presence for " + person.name, "presence", person.name, "edit") : "";
    return `<li><div class="rt-roster-row"><div class="rt-person">${outingName(person.name, h)}${detail ? "<small>" + h(detail) + "</small>" : ""}</div><span class="rt-status status-${["in", "out"].includes(person.status) ? person.status : "unknown"}">${h(stateLabel(person.status))}</span>${edit}</div>${person === me ? ownPresence(person, note) : ""}</li>`;
  }).join("");
  const unavailable = state.presenceUnavailable ? '<p class="rt-empty" role="status">Shared presence unavailable. Showing saved statuses.</p>' : "";
  const walk = '<div class="rt-roster-walk"><h3>Raboon\u2019s last walk</h3>' + walkSummary(state.walks[0], state, true) + "</div>";
  return section("House presence", unavailable + `<ul class="rt-presence">${rows}</ul>` + walk, "", "rt-home-roster");
}
function walkSummary(walk, state, editable) {
  return `<div class="rt-walk-summary"><div class="rt-medallion">${icon("paw")}</div><div><strong${walk ? ' class="walk-elapsed"' : ""}>${walk ? h(elapsed(walk.at, state.now)) : "No walk recorded"}</strong>${walk ? `<p class="walk-when">${h(when(walk.at))} \xB7 ${h(walk.by)}</p>` : ""}</div>${editable ? action("Log walk", "walk-new", { cls: "rt-inset-btn" }) : ""}</div>`;
}
function noticeLists(state) {
  const current = state.notices.filter(
    (n) => n.kind === "announcement" && n.start <= state.now && (!n.end || n.end > state.now)
  );
  const scheduled = state.notices.filter((n) => n.kind === "announcement" && n.start > state.now);
  const history2 = state.notices.filter((n) => n.kind === "announcement" && n.end && n.end <= state.now);
  const events = state.notices.filter((n) => n.kind === "event" && (n.end || n.start) >= state.now).sort((a, b) => a.start.localeCompare(b.start));
  return { current, scheduled, history: history2, events };
}
function noticeFeedback(n) {
  if (n.kind !== "announcement" || !n.reactions) return "";
  const votes = ["up", "down"].map((direction) => {
    const label2 = "Thumbs " + direction;
    const count2 = n.reactions[direction];
    return `<button type="button" data-action="notice-react"${data("id", n.id)} data-reaction="${direction}"
      aria-pressed="${n.reactions.mine === direction}" title="${label2}" aria-label="${label2}, ${h(count2)}">${icon("thumb")}${h(count2)}</button>`;
  }).join("");
  const count = n.comments.length;
  const label = count ? count + (count === 1 ? " comment" : " comments") : "Comment";
  return `<div class="rt-notice-feedback" role="group" aria-label="Feedback on ${h(n.title)}">
    ${votes}<button type="button" data-action="notice-comments"${data("id", n.id)} aria-haspopup="dialog">${icon("comment")}${label}</button></div>`;
}
function noticeRow(n, editable) {
  const isEvent = n.kind === "event";
  const time = isEvent && n.end ? `${when(n.start)} \u2013 ${n.start.slice(0, 10) === n.end.slice(0, 10) ? clock(n.end) : when(n.end)}` : when(n.start);
  return `<article class="rt-notice"><div><small>${h(time)}</small><h3>${h(n.title)}</h3>${n.details ? `<p class="rt-preserve">${h(n.details)}</p>` : ""}${n.location ? `<p>${safeLocation(n.location)}</p>` : ""}</div>${editable ? iconAction("Edit " + n.title, "notice", n.id, "edit") : ""}${noticeFeedback(n)}</article>`;
}
const nextMeal = (state) => state.duties.find((d) => d.kind === "meal" && !d.cancelled && isUpcomingDuty(d, state));
export function currentHouseItems(state) {
  var _a;
  const notices = noticeLists(state);
  return [(_a = nextMeal(state)) == null ? void 0 : _a.id, ...Object.values(notices).map((rows) => rows.map((row) => row.id))];
}
function renderHouse(state, user) {
  const next = nextMeal(state);
  const notices = noticeLists(state);
  const canEdit = (n) => user === "Niffe" || user === n.author;
  const rows = (items) => items.map((n) => noticeRow(n, canEdit(n))).join("");
  const archive = [["scheduled", "Scheduled announcements"], ["history", "Past announcements"]].map(([key, title]) => {
    const items = notices[key];
    return items.length ? `<details class="rt-notice-archive" data-notice-group="${key}"><summary>${title} (${items.length})</summary>${rows(items)}</details>` : "";
  }).join("");
  const announcements = (rows(notices.current) || empty("No current announcements.")) + archive;
  return `<header class="rt-home-heading"><h1>House overview</h1><p>${h(fullDay(state.today))}</p></header><div class="rt-house-grid"><div class="rt-stack">` + mealPanel(next, state, user === "Niffe") + gapsBox(state.gaps) + section("Announcements", announcements, action("Post announcement", "notice-new", { cls: "rt-quiet", icon: "plus" })) + "</div>" + presencePanel(state, user) + section("Upcoming events", rows(notices.events) || empty("No upcoming events."), action("Add event", "event-new", { cls: "rt-quiet", icon: "plus" })) + "</div>";
}
function dutyRow(d, ctx) {
  const assignees = d.kind === "meal" ? [
    ["Cook", d.cook],
    ["Meal cleaner", d.cleaner]
  ] : [["House cleaner", d.cleaner]];
  return `<article class="rt-agenda-row${d.cancelled ? " is-cancelled" : ""}"><div class="rt-time">${d.time ? h(d.time) : icon("house")}</div><div class="rt-agenda-detail"><h3>${h(d.name)}${d.cancelled ? ' <span class="rt-tag">Cancelled</span>' : ""}</h3>${!d.cancelled ? `<div class="rt-assignees">${assignees.map(([label, name]) => `<span>${h(label)} <strong class="${!name ? "rt-open" : ""}">${h(name || "Unassigned")}</strong></span>`).join("")}</div>` : ""}${d.notes ? `<p>${h(d.notes)}</p>` : ""}
    ${!d.cancelled && d.kind === "meal" && d.cook === ctx.user ? action("Cooking reminder", "cook-reminder", { id: d.id, cls: "rt-quiet", icon: "bell" }) : ""}</div>${iconAction("Edit " + d.name, "duty", d.id, "edit")}</article>`;
}
function agendaRow(entry, ctx) {
  if (entry.moveIn) return '<article class="rt-agenda-row"><div class="rt-time">' + icon("house") + '</div><div class="rt-agenda-detail"><h3>Move-in day</h3></div></article>';
  if (entry.d) return dutyRow(entry.d, ctx);
  const event = entry.n;
  const edit = ctx.user === "Niffe" || event.author === ctx.user;
  return `<article class="rt-agenda-row"><div class="rt-time">${h(entry.time)}</div><div class="rt-agenda-detail"><h3>${h(event.title)}</h3>${event.end ? `<small>Until ${h(when(event.end))}</small>` : ""}${event.details ? `<p class="rt-preserve">${h(event.details)}</p>` : ""}${event.location ? `<p>${safeLocation(event.location)}</p>` : ""}</div>${edit ? iconAction("Edit " + event.title, "notice", event.id, "edit") : ""}</article>`;
}
function calendar(state, ctx) {
  let duties = state.duties, events = state.notices.filter((n) => n.kind === "event");
  if (calendarFilter === "gaps") {
    const ids = new Set(state.gaps.map((d) => d.id));
    duties = duties.filter((d) => ids.has(d.id));
    events = [];
  }
  if (calendarFilter === "upcoming") {
    duties = duties.filter((d) => d.date >= state.today);
    events = events.filter((n) => (n.end || n.start).slice(0, 10) >= state.today);
  }
  const entries = [
    ...duties.map((d) => ({ date: d.date, time: d.time || "", d })),
    ...events.map((n) => ({ date: n.start.slice(0, 10), time: clock(n.start), n }))
  ];
  const { startDate, firstMealDate } = state.settings;
  if (startDate && firstMealDate > startDate && calendarFilter !== "gaps" && (calendarFilter === "all" || startDate >= state.today))
    entries.unshift({ date: startDate, time: "", moveIn: true });
  entries.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const days = /* @__PURE__ */ new Map();
  for (const e of entries) {
    if (!days.has(e.date)) days.set(e.date, []);
    days.get(e.date).push(e);
  }
  const filters = [
    ["upcoming", "From today"],
    ["gaps", "Duty gaps"],
    ["all", "All dates"]
  ];
  const tabs = filters.map(
    ([k, v]) => action(v, "calendar-filter", {
      id: k,
      cls: k === calendarFilter ? "is-active" : "",
      extra: ` aria-pressed="${k === calendarFilter}"`
    })
  ).join("");
  const agenda = [...days].map(([date, rows]) => section(fullDay(date), rows.map((e) => agendaRow(e, ctx)).join(""), "", "rt-day")).join("");
  const setup = ctx.user === "Niffe" && !state.settings.startDate ? action("Set retreat dates", "settings", { cls: "rt-quiet" }) : "";
  return heading(
    "Calendar",
    "Retreat agenda",
    action("Chore balance", "chore-balance", { icon: "people" }) + action("Add event", "event-new", { icon: "plus", cls: "primary" })
  ) + `<nav class="rt-tabs" aria-label="Calendar filter">${tabs}</nav>` + (calendarFilter === "gaps" && agenda ? '<p class="rt-form-help">Next 3 days</p>' : "") + (agenda || section(
    "Agenda",
    empty(calendarFilter === "gaps" ? "No open duties in the next 3 days." : "No scheduled entries.") + setup
  ));
}
function balanceContent(state) {
  const { rows, minimum, equal, suggestions } = choreBalance(state);
  const count = minimum === 1 ? "1 assigned role" : minimum + " assigned roles";
  let summary;
  if (equal) {
    summary = minimum === 0 ? "No roles have been assigned yet." : "Everyone has " + count + ".";
  } else {
    const names = typeof Intl.ListFormat === "function" ? new Intl.ListFormat("en-NZ", { style: "long", type: "conjunction" }).format(suggestions) : suggestions.length < 2 ? suggestions.join("") : suggestions.slice(0, -1).join(", ") + " and " + suggestions[suggestions.length - 1];
    summary = `For the next chore, consider <strong>${h(names)}</strong>.`;
  }
  return `<div class="rt-balance">
    <p>${summary}</p>
    <details class="rt-balance-counts"><summary>See counts</summary>
    <table aria-label="Assigned roles across the retreat"><thead><tr><th scope="col">Retreatant</th><th scope="col">Earlier</th><th scope="col">Upcoming</th><th scope="col">Total</th></tr></thead>
    <tbody>${rows.map((row) => `<tr><th scope="row">${h(row.name)}</th><td>${row.earlier}</td><td>${row.upcoming}</td><td>${row.total}</td></tr>`).join("")}</tbody></table>
    <p class="rt-form-help">Suggestions include everyone with the fewest assigned roles. Each saved cook, meal cleaner and house cleaner role counts once. Earlier roles follow the schedule. Today\u2019s house cleaning counts as upcoming.</p></details></div>`;
}
function shopping(state) {
  const { items } = state.shopping;
  const rows = items.map(
    (x) => `<li class="rt-list-row"><button type="button" class="rt-check-btn" data-action="item-toggle"${data("id", x.id)} aria-label="${h((x.acquired ? "Mark as needed: " : "Mark acquired: ") + x.name)}" aria-pressed="${!!x.acquired}"><span class="rt-check ${x.acquired ? "checked" : ""}">${x.acquired ? icon("check") : ""}</span></button><div class="rt-list-copy ${x.acquired ? "is-done" : ""}"><strong>${h(x.name)}</strong>${x.quantity ? `<small>${h(x.quantity)}</small>` : ""}</div>${iconAction("Edit " + x.name, "item", x.id, "edit")}</li>`
  ).join("");
  const orders = state.orders.map(
    (order) => `<details class="rt-order"><summary><span>${h(when(order.orderedAt))}<small>${h(order.orderedBy)}</small></span><span>${order.items.length} ${order.items.length === 1 ? "item" : "items"}</span></summary><ul>${order.items.map((x) => `<li><span>${h(x.name)} ${h(x.quantity)}</span><small>${x.acquired ? "Acquired" : "Unacquired"}</small></li>`).join("")}</ul></details>`
  ).join("");
  return heading(
    "Shopping list",
    "House supplies",
    action("Add item", "item-new", { icon: "plus", cls: "primary" })
  ) + section(
    "Current list",
    rows ? `<ul class="rt-list">${rows}</ul><div class="rt-panel-footer">${action("Order placed", "order")}</div>` : empty("The list is empty."),
    `<span class="rt-count">${items.filter((x) => x.acquired).length} / ${items.length} acquired</span>`
  ) + section("Previous orders", orders || empty("No orders placed."));
}
function walks(state) {
  const sorted = [...state.walks].sort((a, b) => b.at.localeCompare(a.at));
  return heading("Raboon\u2019s walks", "House log", action("Log walk", "walk-new", { icon: "plus", cls: "primary" })) + section("Last walk", walkSummary(sorted[0], state, false)) + section(
    "Walk history",
    sorted.length ? sorted.map(
      (w) => `<article class="rt-history-row"><div><h3>${h(when(w.at))}</h3><small>${h(w.by)}</small>${w.note ? `<p class="rt-preserve">${h(w.note)}</p>` : ""}</div>${iconAction("Correct walk on " + when(w.at), "walk", w.id, "edit")}</article>`
    ).join("") : empty("No walks recorded.")
  );
}
function settings(state, user) {
  const s = state.settings;
  return heading("Settings", "Retreat and account") + section(
    "Retreat",
    `<dl class="rt-facts"><div><dt>Timezone</dt><dd>Pacific/Auckland</dd></div><div><dt>Retreat dates</dt><dd>${s.startDate && s.endDate ? h(dayLabel(s.startDate) + " \u2013 " + dayLabel(s.endDate)) : "Not configured"}</dd></div><div><dt>Meals begin</dt><dd>${s.startDate && s.endDate ? h(dayLabel(s.firstMealDate || s.startDate)) : "Not configured"}</dd></div><div><dt>First house cleaning</dt><dd>${s.firstCleaningDate ? h(dayLabel(s.firstCleaningDate)) : "Not configured"}</dd></div><div><dt>Meal defaults</dt><dd>${s.meals.map((m) => h(m.name) + " \xB7 " + h(m.time)).join("<br>") || "None"}</dd></div></dl>${user === "Niffe" ? `<div class="rt-panel-footer">${action("Edit retreat settings", "retreat-settings")}${action("Notification defaults", "push-defaults", { cls: "rt-quiet" })}</div>` : ""}`
  ) + "<div data-settings-extras></div>";
}
function modal(ctx, title, markup, submit) {
  var _a;
  const el = ctx.openDialog(title, markup, submit);
  return ((_a = el == null ? void 0 : el.matches) == null ? void 0 : _a.call(el, "form")) ? el : document.querySelector("dialog[open] form");
}
function confirmDelete(ctx, title, object, actionName, extra) {
  return modal(
    ctx,
    title,
    `<p>Delete this entry?</p>${save("Delete")}`,
    () => ctx.mutate(actionName, { id: object.id, version: object.version, ...extra })
  );
}
const deleteButton = '<button type="button" class="btn rt-danger" data-remove>Delete</button>';
function bindDelete(form, fn) {
  var _a;
  (_a = form == null ? void 0 : form.querySelector("[data-remove]")) == null ? void 0 : _a.addEventListener("click", fn);
}
function dutyDialog(ctx, d) {
  var _a;
  const people = [["", "Unassigned"], ...ctx.state.people.map((p) => [p.name, p.name])];
  const meal = d.kind === "meal";
  const timeControls = meal ? `<div class="rt-fields">${field("Meal time", input("time", "time", d.time, "required"))}<div class="rt-delays"><button type="button" class="btn" data-delay="15">+15 min</button><button type="button" class="btn" data-delay="30">+30 min</button></div></div>` : "";
  const defaults = d.date !== d.defaultDate || meal && d.time !== d.defaultTime;
  let restored = false;
  const form = modal(
    ctx,
    d.name,
    `<p class="rt-form-help">This occurrence only</p>${field("Date", input("date", "date", d.date, "required"))}${timeControls}
    ${defaults ? '<button class="btn rt-quiet" type="button" data-restore>Use default date and time</button>' : ""}
    <div class="rt-fields">${meal ? field("Cook", select("cook", people, d.cook || "")) : ""}${field(meal ? "Meal cleaner" : "House cleaner", select("cleaner", people, d.cleaner || ""))}</div>
    <details class="rt-assignment-balance"><summary>Chore balance</summary>${balanceContent(ctx.state)}</details>
    ${field("Notes (optional)", textarea("notes", d.notes, 500))}
    <label class="rt-checkbox-label"><input type="checkbox" name="cancelled" ${d.cancelled ? "checked" : ""}>Cancel this occurrence</label>${save()}`,
    (f) => {
      const fields = {
        id: d.id,
        version: d.version,
        cleaner: value(f, "cleaner") || null,
        notes: value(f, "notes"),
        cancelled: f.elements.cancelled.checked
      };
      if (value(f, "date") !== d.date || restored)
        fields.date = value(f, "date") === d.defaultDate ? null : value(f, "date");
      if (meal) {
        fields.cook = value(f, "cook") || null;
        if (value(f, "time") !== d.time || restored)
          fields.time = value(f, "time") === d.defaultTime ? null : value(f, "time");
      }
      return ctx.mutate("duty.save", fields);
    }
  );
  (_a = form == null ? void 0 : form.querySelector("[data-restore]")) == null ? void 0 : _a.addEventListener("click", () => {
    form.elements.date.value = d.defaultDate;
    if (meal) form.elements.time.value = d.defaultTime;
    restored = true;
  });
  for (const delay of (form == null ? void 0 : form.querySelectorAll("[data-delay]")) || []) {
    delay.addEventListener("click", () => {
      if (!form.elements.date.value || !form.elements.time.value) return;
      const shifted = /* @__PURE__ */ new Date(form.elements.date.value + "T" + form.elements.time.value + ":00Z");
      shifted.setUTCMinutes(shifted.getUTCMinutes() + Number(delay.dataset.delay));
      form.elements.date.value = shifted.toISOString().slice(0, 10);
      form.elements.time.value = shifted.toISOString().slice(11, 16);
    });
  }
}
function presenceDialog(ctx, person) {
  const own = person.name === ctx.user;
  const form = modal(
    ctx,
    own ? "Outing note" : person.name + "\u2019s presence",
    (own ? "" : field(
      "Status",
      select(
        "status",
        [
          ["in", "In"],
          ["out", "Out"]
        ],
        person.status
      )
    )) + field("Outing note (optional)", input("note", "text", person.status === "out" ? person.note : "", 'maxlength="180" aria-describedby="outing-visibility"')) + '<p id="outing-visibility" class="access-hint">Anyone viewing the house dashboard can read this note while the status is Out.</p>' + save(),
    (f) => ctx.mutate("presence.set", {
      name: person.name,
      status: own ? "out" : value(f, "status"),
      note: own || value(f, "status") === "out" ? value(f, "note") : ""
    })
  );
  if (!own && form) {
    const update = () => {
      const hidden = value(form, "status") !== "out";
      form.elements.note.closest("label").hidden = hidden;
      form.querySelector("#outing-visibility").hidden = hidden;
    };
    form.elements.status.addEventListener("change", update);
    update();
  }
}
function commentsDialog(ctx, notice) {
  let pending;
  const form = modal(
    ctx,
    "Comments",
    `<strong class="rt-comment-subject"></strong>
    <ol class="rt-comments" aria-label="Comments" aria-live="polite" tabindex="0" hidden></ol>
    ${field("Add a comment", '<textarea name="comment" rows="3" maxlength="1000" required></textarea>')}
    ${save("Post comment")}`,
    async (f) => {
      const text = value(f, "comment");
      if (!text) throw new Error("Enter a comment.");
      if (text !== (pending == null ? void 0 : pending.text)) pending = { id: notice.id, text, commentId: crypto.randomUUID() };
      f.elements.comment.readOnly = true;
      try {
        await ctx.mutate("notice.comment", pending);
        if (ctx.isCurrent()) ctx.toast("Comment posted");
      } finally {
        f.elements.comment.readOnly = false;
      }
    }
  );
  const subject = form.querySelector(".rt-comment-subject");
  const list = form.querySelector(".rt-comments");
  const submit = form.querySelector('button[type="submit"]');
  form.updateComments = (state) => {
    const current = state.notices.find((n) => n.id === notice.id && n.reactions);
    const title = (current == null ? void 0 : current.title) || "This announcement is no longer available.";
    if (subject.textContent !== title) subject.textContent = title;
    if (!form.dataset.saving) submit.disabled = !current;
    if (!current) {
      list.hidden = true;
      list.replaceChildren();
      return;
    }
    const added = current.comments.slice(list.children.length);
    if (!added.length) return;
    const atEnd = list.scrollHeight - list.clientHeight - list.scrollTop < 8;
    list.insertAdjacentHTML("beforeend", added.map(
      (c) => `<li><strong>${h(c.author)}</strong> <small>${h(when(c.createdAt))}</small><p class="rt-preserve">${h(c.text)}</p></li>`
    ).join(""));
    list.hidden = false;
    if (atEnd) list.scrollTop = list.scrollHeight;
  };
  form.updateComments(ctx.state);
}
function noticeDialog(ctx, kind, n) {
  const event = kind === "event", names = ctx.state.people.map((p) => p.name);
  const title = n ? event ? "Edit event" : "Edit announcement" : event ? "Add event" : "Post announcement";
  const form = modal(
    ctx,
    title,
    `
    ${field("Title", input("title", "text", n == null ? void 0 : n.title, 'maxlength="120" required'))}
    ${field(event ? "Starts" : "Publish at", input("start", "datetime-local", (n == null ? void 0 : n.start) || ctx.state.now, "required"))}
    ${field(event ? "Ends (optional)" : "Expires (optional)", input("end", "datetime-local", n == null ? void 0 : n.end))}
    ${field("Details (optional)", textarea("details", n == null ? void 0 : n.details))}
    ${field("Location or joining link (optional)", input("location", "text", n == null ? void 0 : n.location, 'maxlength="500"'))}
    ${event ? field("Reminder before start (minutes, optional)", input("minutes", "number", n == null ? void 0 : n.reminderMinutes, 'min="0" max="10080" step="1"')) : ""}
    ${field(
      "Notify",
      select(
        "audience",
        [
          ["all", "Everyone"],
          ["selected", "Selected people"]
        ],
        Array.isArray(n == null ? void 0 : n.recipients) ? "selected" : "all"
      )
    )}
    <fieldset class="rt-recipients" data-recipients><legend>Recipients</legend>${names.map((name) => {
      var _a;
      return `<label class="rt-checkbox-label"><input type="checkbox" name="recipient" value="${h(name)}" ${((_a = n == null ? void 0 : n.recipients) == null ? void 0 : _a.includes(name)) ? "checked" : ""}>${h(name)}</label>`;
    }).join("")}</fieldset>
    ${save(n ? "Save" : event ? "Add event" : "Post", n ? deleteButton : "")}`,
    (f) => {
      const recipients = value(f, "audience") === "all" ? null : [...f.querySelectorAll('[name="recipient"]:checked')].map((el) => el.value);
      if ((recipients == null ? void 0 : recipients.length) === 0) throw new Error("Select at least one recipient.");
      const end = value(f, "end"), start = value(f, "start");
      if (end && end <= start)
        throw new Error(event ? "End time must be after the start." : "Expiry must be after publication.");
      return ctx.mutate("notice.save", {
        ...n ? { id: n.id, version: n.version } : {},
        kind,
        title: value(f, "title"),
        start,
        end: end || null,
        details: value(f, "details"),
        location: value(f, "location"),
        recipients,
        reminderMinutes: event && value(f, "minutes") !== "" ? Number(value(f, "minutes")) : null
      });
    }
  );
  if (form) {
    const update = () => {
      form.querySelector("[data-recipients]").hidden = value(form, "audience") === "all";
    };
    form.elements.audience.addEventListener("change", update);
    update();
    if (n) bindDelete(form, () => confirmDelete(ctx, "Delete " + kind, n, "notice.delete"));
  }
}
function itemDialog(ctx, item) {
  const listId = ctx.state.shopping.id;
  const form = modal(
    ctx,
    item ? "Edit item" : "Add item",
    field("Item", input("name", "text", item == null ? void 0 : item.name, 'maxlength="160" required')) + field("Quantity or note (optional)", input("quantity", "text", item == null ? void 0 : item.quantity, 'maxlength="250"')) + save(item ? "Save" : "Add item", item ? deleteButton : ""),
    (f) => ctx.mutate("item.save", {
      listId,
      ...item ? { id: item.id, version: item.version } : {},
      name: value(f, "name"),
      quantity: value(f, "quantity")
    })
  );
  if (item) bindDelete(form, () => confirmDelete(ctx, "Remove item", item, "item.delete", { listId }));
}
function orderDialog(ctx) {
  const list = ctx.state.shopping, remaining = list.items.filter((i) => !i.acquired).length;
  const markup = `<p>Archive this list and start a new one.</p>${remaining ? `<fieldset class="rt-order-choices"><legend>${remaining} unacquired ${remaining === 1 ? "item" : "items"}</legend><label class="rt-checkbox-label"><input type="radio" name="carry" value="yes" checked>Carry forward to new list</label><label class="rt-checkbox-label"><input type="radio" name="carry" value="no">Keep only in archived list</label></fieldset>` : ""}${save("Order placed")}`;
  modal(
    ctx,
    "Order placed",
    markup,
    (f) => ctx.mutate("shopping.order", {
      listId: list.id,
      listVersion: list.version,
      carry: value(f, "carry") === "yes"
    })
  );
}
function walkDialog(ctx, w) {
  const form = modal(
    ctx,
    w ? "Correct walk" : "Log walk",
    field(
      "Walk time",
      input("at", "datetime-local", (w == null ? void 0 : w.at) || ctx.state.now, 'required max="' + h(ctx.state.now) + '"')
    ) + field("Note (optional)", textarea("note", w == null ? void 0 : w.note, 500)) + save(w ? "Save" : "Log walk", w ? deleteButton : ""),
    (f) => ctx.mutate("walk.save", {
      ...w ? { id: w.id, version: w.version } : {},
      at: value(f, "at"),
      note: value(f, "note")
    })
  );
  if (w) bindDelete(form, () => confirmDelete(ctx, "Delete walk", w, "walk.delete"));
}
function settingsDialog(ctx) {
  const s = ctx.state.settings;
  const mealRow = (m) => `<div class="rt-meal-form" data-meal${data("id", (m == null ? void 0 : m.id) || "")}>${field("Meal", input("mealName", "text", m == null ? void 0 : m.name, 'required maxlength="60"'))}${field("Time", input("mealTime", "time", m == null ? void 0 : m.time, "required"))}<button type="button" class="rt-icon-btn" aria-label="Remove meal default" data-minus>${icon("trash")}</button></div>`;
  const form = modal(
    ctx,
    "Retreat settings",
    `<div class="rt-fields">${field("Start date", input("startDate", "date", s.startDate))}${field("End date", input("endDate", "date", s.endDate))}</div>
    <div class="rt-fields">${field("Meals begin", input("firstMealDate", "date", s.firstMealDate))}${field("First house cleaning", input("firstCleaningDate", "date", s.firstCleaningDate))}</div>
    <p class="rt-form-help">Leave \u201CMeals begin\u201D blank to use the retreat start date.</p>
    <fieldset class="rt-meal-defaults"><legend>Recurring meal defaults</legend><div data-meals>${s.meals.map(mealRow).join("")}</div><button type="button" class="btn rt-quiet" data-plus>${icon("plus")}Add meal type</button></fieldset>${save()}`,
    (f) => {
      const meals = [...f.querySelectorAll("[data-meal]")].map((row) => ({
        ...row.dataset.id ? { id: row.dataset.id } : {},
        name: row.querySelector('[name="mealName"]').value.trim(),
        time: row.querySelector('[name="mealTime"]').value
      }));
      const startDate = value(f, "startDate") || null, endDate = value(f, "endDate") || null;
      if (!!startDate !== !!endDate) throw new Error("Set both retreat dates.");
      if (startDate && endDate < startDate) throw new Error("The retreat ends before it starts.");
      return ctx.mutate("settings.save", {
        version: s.version,
        startDate,
        endDate,
        firstMealDate: value(f, "firstMealDate") || null,
        firstCleaningDate: value(f, "firstCleaningDate") || null,
        meals
      });
    }
  );
  const rows = form == null ? void 0 : form.querySelector("[data-meals]");
  form == null ? void 0 : form.querySelector("[data-plus]").addEventListener("click", () => {
    rows.insertAdjacentHTML("beforeend", mealRow(null));
    rows.lastElementChild.querySelector("input").focus();
  });
  rows == null ? void 0 : rows.addEventListener("click", (e) => {
    if (e.target.closest("[data-minus]")) e.target.closest("[data-meal]").remove();
  });
}
export function renderShared(root, view, ctx) {
  var _a, _b, _c;
  if (view === "display") return renderHouseDisplay(root, ctx);
  const { state, user } = ctx;
  const openArchives = view === "house" && currentUser === user ? Array.from(root.querySelectorAll("details[data-notice-group][open]"), (group) => group.dataset.noticeGroup) : [];
  if (currentUser !== user) {
    calendarFilter = "upcoming";
    currentUser = user;
  }
  if (view === "calendar" && location.hash === "#calendar/gaps") calendarFilter = "gaps";
  root.classList.add("rt-root");
  const content = view === "calendar" ? calendar(state, ctx) : view === "shopping" ? shopping(state) : view === "walks" ? walks(state) : view === "settings" ? settings(state, user) : renderHouse(state, user);
  const focusedOuting = root.contains(document.activeElement) && document.activeElement.dataset.outingPerson;
  const focusedReaction = root.contains(document.activeElement) && document.activeElement.dataset.reaction;
  const focusedId = focusedReaction && document.activeElement.dataset.id;
  root.innerHTML = `<div class="rt-view">${content}</div>`;
  for (const group of root.querySelectorAll("details[data-notice-group]"))
    group.open = openArchives.includes(group.dataset.noticeGroup);
  if (focusedOuting) (_a = root.querySelector(`[data-outing-person="${CSS.escape(focusedOuting)}"]`)) == null ? void 0 : _a.focus({ preventScroll: true });
  if (focusedReaction) (_b = root.querySelector(`[data-reaction="${focusedReaction}"][data-id="${CSS.escape(focusedId)}"]`)) == null ? void 0 : _b.focus({ preventScroll: true });
  if (view === "settings") (_c = ctx.onSettingsExtras) == null ? void 0 : _c.call(ctx, root.querySelector("[data-settings-extras]"));
  const container = root.querySelector(".rt-view");
  container.addEventListener("click", async (e) => {
    var _a2;
    const personName = (_a2 = e.target.closest("button[data-outing-person]")) == null ? void 0 : _a2.dataset.outingPerson;
    if (personName) return openOutingNote(ctx, personName);
    const button = e.target.closest("button[data-action]");
    if (!button || !container.contains(button)) return;
    const { action: name, id } = button.dataset;
    const find = (records) => records.find((row) => row.id === id);
    try {
      switch (name) {
        case "settings":
          return ctx.navigate("settings");
        case "gaps":
          calendarFilter = "gaps";
          location.hash = "calendar/gaps";
          return;
        case "gap-preview":
          return gapPreview(ctx);
        case "chore-balance":
          return modal(ctx, "Chore balance", balanceContent(state), () => {
          });
        case "calendar-filter":
          calendarFilter = id;
          history.replaceState(history.state, "", id === "gaps" ? "#calendar/gaps" : "#calendar");
          return renderShared(root, view, ctx);
        case "self-status": {
          const me = state.people.find((p) => p.name === user);
          if ((me == null ? void 0 : me.status) === id) return;
          button.disabled = true;
          await ctx.mutate("presence.set", { status: id });
          break;
        }
        case "presence":
          return presenceDialog(
            ctx,
            id === state.raboon.name ? state.raboon : state.people.find((p) => p.name === id)
          );
        case "duty":
          return dutyDialog(ctx, find(state.duties));
        case "cook-reminder":
          return await (await import("./notifications.js?v=5b0cbcc839cc")).editCookReminder(ctx, id);
        case "notice-new":
          return noticeDialog(ctx, "announcement");
        case "notice-comments":
          return commentsDialog(ctx, find(state.notices));
        case "notice-react": {
          const group = button.closest(".rt-notice-feedback");
          if (group.hasAttribute("aria-busy")) return;
          group.setAttribute("aria-busy", "true");
          const choice = button.dataset.reaction;
          const reaction = find(state.notices).reactions.mine === choice ? null : choice;
          try {
            await ctx.mutate("notice.react", { id, reaction });
          } finally {
            group.removeAttribute("aria-busy");
          }
          break;
        }
        case "event-new":
          return noticeDialog(ctx, "event");
        case "notice": {
          const n = find(state.notices);
          return noticeDialog(ctx, n.kind, n);
        }
        case "item-new":
          return itemDialog(ctx);
        case "item":
          return itemDialog(ctx, find(state.shopping.items));
        case "item-toggle": {
          const item = find(state.shopping.items);
          button.disabled = true;
          await ctx.mutate("item.save", {
            listId: state.shopping.id,
            id,
            version: item.version,
            name: item.name,
            quantity: item.quantity,
            acquired: !item.acquired
          });
          break;
        }
        case "order":
          return orderDialog(ctx);
        case "walk-new":
          return walkDialog(ctx);
        case "walk":
          return walkDialog(ctx, find(state.walks));
        case "retreat-settings":
          return settingsDialog(ctx);
        case "push-defaults":
          return await (await import("./notifications.js?v=5b0cbcc839cc")).editRetreatPushDefaults(ctx);
      }
    } catch (err) {
      button.disabled = false;
      ctx.toast(err.message || "Unable to save this change.");
    }
  });
}
