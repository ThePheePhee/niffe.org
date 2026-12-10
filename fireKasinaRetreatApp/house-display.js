import { aucklandEpoch } from "./time.js?v=ee2e1266054d";
import { openOutingNote, outingName } from "./outing-note.js?v=ee2e1266054d";
import { attachFoodDownload } from "./food-report.js?v=ee2e1266054d";
const weekdays = new Intl.DateTimeFormat("en-NZ", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long"
});
const shortDay = new Intl.DateTimeFormat("en-NZ", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short"
});
const title = {
  meal: "Next meal",
  people: "House presence",
  cleaning: "House cleaning",
  walk: "Raboon\u2019s last walk",
  gaps: "Duty gaps in the next 72 hours",
  announcements: "Announcements",
  events: "Upcoming events"
};
const status = { in: "In", out: "Out", unknown: "Unknown" };
const dateOf = (value) => /* @__PURE__ */ new Date(value.slice(0, 10) + "T12:00:00Z");
const briefDate = (value) => shortDay.format(dateOf(value));
const stamp = (value) => value ? briefDate(value) + " \xB7 " + value.slice(11, 16) : "";
function ago(at, now) {
  const min = Math.max(0, Math.floor((aucklandEpoch(now) - aucklandEpoch(at)) / 6e4));
  if (min === 0) return "Just now";
  if (min < 60) return min + " min ago";
  const hour = Math.floor(min / 60), remainder = min % 60;
  if (hour < 24) return hour + " h" + (remainder ? " " + remainder + " min" : "") + " ago";
  const days = Math.floor(hour / 24);
  return days + (days === 1 ? " day ago" : " days ago");
}
const join = (...parts) => parts.filter(Boolean).join(" \xB7 ");
export function renderHouseDisplay(root, ctx) {
  var _a, _b, _c;
  const { state, escape: h } = ctx;
  const { nextMeal, houseCleaning, lastWalk, today } = state;
  const announcements = [...state.announcements].sort((a, b) => b.start.localeCompare(a.start));
  const events = state.events, gaps = state.gaps;
  const roster = [...state.people, state.raboon];
  function presenceControl(p) {
    const next = p.status === "in" ? "out" : "in";
    const label = p.status === "unknown" ? p.name + ": choose in or out" : p.name + ": " + status[p.status] + ". Mark " + next;
    return `<button type="button" class="hd-state hd-${p.status}" data-presence-name="${h(p.name)}" aria-label="${h(label)}" title="${h(label)}">${h(status[p.status])}<span aria-hidden="true"> \u21C4</span></button>`;
  }
  const viewButton = (key, label) => `<button type="button" class="hd-more" data-board-detail="${key}" aria-label="${h(title[key] + " details")}" aria-haspopup="dialog">${h(label)}</button>`;
  function panelHead(key, label, button) {
    return `<div class="hd-panel-head"><h2>${h(label)}</h2>${button ? viewButton(key, button) : ""}</div>`;
  }
  const fact = (label, value) => `<div><dt>${h(label)}</dt><dd>${h(value || "Unassigned")}</dd></div>`;
  const gapWhen = (item) => join(item.date === today ? "Today" : briefDate(item.date), item.time);
  const eventWhen = (item) => join(item.start.slice(0, 10) === today ? "Today" : briefDate(item.start), item.start.slice(11, 16));
  const empty = (text) => `<p class="hd-empty">${h(text)}</p>`;
  function bulletin(key, rows, fallback) {
    const visible = rows.slice(0, 2);
    const body = visible.map(
      (item, index) => `<li class="hd-bulletin-row${index ? " hd-second" : ""}">
      ${key === "events" ? `<time datetime="${h(item.start)}">${h(eventWhen(item))}</time>` : ""}
      <span>${h(item.title)}</span></li>`
    ).join("");
    return `<section class="hd-bulletin">${panelHead(key, title[key], rows.length ? "View " + rows.length : "")}
      ${rows.length ? `<ul>${body}</ul>` : empty(fallback)}</section>`;
  }
  const focusKey = root.contains(document.activeElement) && document.activeElement.dataset.boardDetail;
  const focusPerson = root.contains(document.activeElement) && document.activeElement.dataset.presenceName;
  const focusOuting = root.contains(document.activeElement) && document.activeElement.dataset.outingPerson;
  const focusFood = root.contains(document.activeElement) && document.activeElement.hasAttribute("data-food-download");
  root.classList.add("house-display");
  const mealDate = nextMeal ? nextMeal.date === today ? "Today" : briefDate(nextMeal.date) : "";
  const firstGap = gaps[0];
  const gapCount = gaps.reduce((count, gap) => count + gap.missing.length, 0);
  const gapLabel = firstGap ? join(gapWhen(firstGap), firstGap.name) : "";
  root.innerHTML = `<div class="hd-board">
    <header class="hd-heading"><h1>House display</h1><div class="hd-heading-tools"><p>${h(weekdays.format(dateOf(today)))}</p><button class="hd-more" type="button" data-food-download aria-label="Download food summary (CSV)">Food summary (CSV)</button></div></header>
    <div class="hd-top">
      <section class="hd-meal">${panelHead("meal", "Next meal", nextMeal ? "Details" : "")}
        ${nextMeal ? `<div class="hd-meal-main"><div><p>${h(mealDate)}</p><h3>${h(nextMeal.name)}</h3></div><time>${h(nextMeal.time)}</time></div>
          <dl class="hd-assignments">${fact("Cook", nextMeal.cook)}${fact("Meal cleaner", nextMeal.cleaner)}</dl>` : '<p class="hd-no-meal">No meal scheduled</p>'}
      </section>
      <section class="hd-people">${panelHead("people", title.people, "Check-in times")}
        ${state.presenceUnavailable ? '<p class="hd-sub" role="status">Shared presence unavailable. Showing saved statuses.</p>' : ""}
        <ul>${roster.map((p) => `<li>${outingName(p.name, h, p.status === "out" && !state.presenceUnavailable ? p.note : "")}${presenceControl(p)}</li>`).join("")}</ul>
      </section>
    </div>
    <div class="hd-house-facts${firstGap ? "" : " hd-no-gaps"}">
      <section>${panelHead("cleaning", "Today\u2019s house cleaner", "")}<p class="hd-fact-value">${h(houseCleaning ? houseCleaning.cleaner || "Unassigned" : "None scheduled")}</p></section>
      <section>${panelHead("walk", title.walk, "")}<p class="hd-fact-value${lastWalk ? " walk-elapsed" : ""}">${h(lastWalk ? ago(lastWalk.at, state.now) : "No walk recorded")}</p>${lastWalk ? `<p class="hd-sub walk-when">${h(join(stamp(lastWalk.at), lastWalk.by, Number.isInteger(state.walksToday) && state.walksToday + (state.walksToday === 1 ? " walk today" : " walks today")))}</p>` : ""}</section>
      ${firstGap ? `<section class="hd-gaps">${panelHead("gaps", "Duty gaps \xB7 next 72 h", "View " + gapCount + (gapCount === 1 ? " role" : " roles"))}
        <p class="hd-gap-main">${h(gapLabel)}</p><p class="hd-sub">${h(firstGap.missing.join(" and "))} needed</p></section>` : ""}
    </div>
    <div class="hd-bulletins">${bulletin("announcements", announcements, "No current announcements.")}${bulletin("events", events, "No upcoming events.")}</div>
  </div>`;
  const detailRow = (label, secondary) => `<li><strong>${h(label)}</strong>${secondary ? `<p>${h(secondary)}</p>` : ""}</li>`;
  const timeRange = (start, end) => stamp(start) + (end ? " \u2013 " + (start.slice(0, 10) === end.slice(0, 10) ? end.slice(11, 16) : stamp(end)) : "");
  function detailRows(key) {
    if (key === "meal" && !nextMeal) return detailRow("No meal scheduled");
    if (key === "meal")
      return detailRow(nextMeal.name, join(briefDate(nextMeal.date), nextMeal.time)) + detailRow("Cook", nextMeal.cook || "Unassigned") + detailRow("Meal cleaner", nextMeal.cleaner || "Unassigned");
    if (key === "people")
      return roster.map(
        (p) => detailRow(p.name, join(status[p.status], p.changedAt ? stamp(p.changedAt) : "No check-in"))
      ).join("");
    if (key === "gaps")
      return gaps.map((g) => detailRow(g.name, join(gapWhen(g), g.missing.join(" and ") + " needed"))).join("");
    const rows = key === "announcements" ? announcements : events;
    return rows.map((n) => detailRow(n.title, timeRange(n.start, n.end))).join("");
  }
  attachFoodDownload(root.querySelector("[data-food-download]"), ctx);
  root.querySelector(".hd-board").addEventListener("click", async (event) => {
    var _a2, _b2;
    const name = (_a2 = event.target.closest("button[data-outing-person]")) == null ? void 0 : _a2.dataset.outingPerson;
    if (name) return openOutingNote(ctx, name);
    const button = event.target.closest("button[data-presence-name]");
    if (button) {
      const person = roster.find((p) => p.name === button.dataset.presenceName);
      const save = (status2) => ctx.mutate("presence.set", { name: person.name, status: status2 });
      if (person.status === "unknown") {
        ctx.openDialog(person.name + "\u2019s presence", '<div class="actions"><button class="btn" type="submit" value="in">Mark in</button><button class="btn" type="submit" value="out">Mark out</button></div>', (_form, submitter) => save(submitter.value));
      } else {
        button.disabled = true;
        try {
          await save(person.status === "in" ? "out" : "in");
        } catch (error) {
          ctx.toast(error.message);
        } finally {
          button.disabled = false;
        }
      }
      return;
    }
    const key = (_b2 = event.target.closest("button[data-board-detail]")) == null ? void 0 : _b2.dataset.boardDetail;
    if (!key) return;
    const form = ctx.openDialog(title[key], `<ul class="hd-detail-list">${detailRows(key)}</ul>`, () => {
    });
    form.dataset.boardDetailView = key;
  });
  const detail = document.querySelector("dialog[open] form[data-board-detail-view]");
  if (detail) {
    const body = detail.querySelector(".hd-detail-list");
    const rows = detailRows(detail.dataset.boardDetailView);
    if (body.innerHTML !== rows) body.innerHTML = rows;
  }
  if (focusKey) (_a = root.querySelector(`[data-board-detail="${focusKey}"]`)) == null ? void 0 : _a.focus({ preventScroll: true });
  if (focusFood) root.querySelector("[data-food-download]").focus({ preventScroll: true });
  if (focusPerson) (_b = root.querySelector(`[data-presence-name="${CSS.escape(focusPerson)}"]`)) == null ? void 0 : _b.focus({ preventScroll: true });
  if (focusOuting) (_c = root.querySelector(`[data-outing-person="${CSS.escape(focusOuting)}"]`)) == null ? void 0 : _c.focus({ preventScroll: true });
}
