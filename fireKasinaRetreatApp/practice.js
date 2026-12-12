import { icon } from "./icons.js?v=e44f3d6ddc0f";
import { wallMinute, aucklandEpoch } from "./time.js?v=e44f3d6ddc0f";
import { duration, shiftDay, dayLabel, summarize, types } from "./practice-stats.js?v=e44f3d6ddc0f";
import { attachVoice, listenToSession, voiceFields } from "./practice-voice.js?v=e44f3d6ddc0f";
import { backupControls } from "./practice-backup.js?v=e44f3d6ddc0f";
import { attachImages, imageFields, viewImages } from "./practice-images.js?v=e44f3d6ddc0f";
let tab = "dashboard", length = 7, end = null, selected = null, historyDate = "", historyLimit = 25;
export function resetPracticeView() {
  unbindCloud();
  tab = "dashboard";
  length = 7;
  end = null;
  selected = null;
  historyDate = "";
  historyLimit = 25;
}
let unbindCloud = () => {
};
const savedTime = new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium", timeStyle: "short" });
function bindCloud(root, ctx) {
  unbindCloud();
  const panel = root.querySelector("[data-journal-cloud]");
  if (!panel) return;
  const text = panel.querySelector("[role=status]"), retry = panel.querySelector("button");
  let receivedEvent = false;
  function show(state) {
    if (!panel.isConnected || !ctx.isCurrent() || state.user !== ctx.user) return;
    const label = {
      checking: "Checking cloud backup\u2026",
      saving: "Saving encrypted changes\u2026",
      synced: "Cloud backup up to date.",
      pending: "Cloud backup pending. " + (state.error || "Reconnect to retry.")
    };
    text.textContent = (label[state.phase] || label.checking) + (state.lastSavedAt ? " Last backed up " + savedTime.format(new Date(state.lastSavedAt)) + " Auckland time." : "") + (state.hasConflicts ? " Different edits were preserved. Review your session history." : "");
    retry.hidden = state.phase !== "pending";
  }
  function update(event) {
    if (event.detail.user !== ctx.user) return;
    receivedEvent = true;
    show(event.detail);
    if (event.detail.changed && event.detail.phase === "synced" && panel.isConnected && ctx.isCurrent() && !document.querySelector("dialog[open]"))
      ctx.refresh(true).catch(() => {
      });
  }
  window.addEventListener("retreat-journal-cloud", update);
  unbindCloud = () => {
    window.removeEventListener("retreat-journal-cloud", update);
    unbindCloud = () => {
    };
  };
  retry.onclick = () => ctx.api("/api/practice/sync", { method: "POST", body: {} }).then(show).catch((error) => show({ user: ctx.user, phase: "pending", error: error.message }));
  ctx.api("/api/practice/sync-status").then((state) => {
    if (!receivedEvent) show(state);
  }).catch(() => {
  });
}
const dShort = (date) => dayLabel(date, { day: "numeric", month: "short" });
const dLong = (date) => dayLabel(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const clock = (instant) => wallMinute(instant).slice(11, 16);
function editSession(ctx, entry) {
  var _a, _b, _c;
  const previous = ctx.entries.reduce((last, row) => !last || row.id > last.id ? row : last, null);
  const minutes = (_b = (_a = entry == null ? void 0 : entry.minutes) != null ? _a : previous == null ? void 0 : previous.minutes) != null ? _b : 30;
  const now = ctx.state.sample ? aucklandEpoch(ctx.state.now) : Date.now();
  const start = (entry == null ? void 0 : entry.start) || wallMinute(now - minutes * 6e4);
  const type = (entry == null ? void 0 : entry.type) || (previous == null ? void 0 : previous.type) || "Seated";
  const form = ctx.openDialog(
    entry ? "Edit session" : "Log a session",
    `<div class="practice-form-pair">
    <label class="field">Date<input name="date" type="date" required value="${start.slice(0, 10)}" max="${ctx.state.today}"></label>
    <label class="field">Start time \xB7 Auckland<input name="time" type="time" required value="${start.slice(11, 16)}"></label></div>
    <label class="field">Duration in minutes<input type="number" name="minutes" min="1" max="1440" required inputmode="numeric" value="${minutes}"></label>
    <fieldset class="type-picker"><legend>Practice type</legend>${types.map((t) => `<label><input type="radio" name="type" value="${t}" ${t === type ? "checked" : ""}>${t}</label>`).join("")}</fieldset>
    <label class="field">Notes <span class="optional">Optional</span><textarea name="notes" rows="3" maxlength="2000">${ctx.escape((entry == null ? void 0 : entry.notes) || "")}</textarea></label>
    ${voiceFields}
    ${imageFields}
    <div class="actions practice-form-actions">${entry ? '<button type="button" class="btn" data-remove>Delete</button>' : ""}<button class="btn primary" type="submit">Save session</button></div>`,
    async (f) => {
      const v = f.elements;
      const saved = await ctx.api("/api/practice/save", {
        method: "POST",
        body: {
          ...entry ? { id: entry.id, version: entry.version } : {},
          start: v.date.value + "T" + v.time.value,
          minutes: Number(v.minutes.value),
          type: v.type.value,
          notes: v.notes.value,
          ...await voiceChange(),
          ...await imageChange()
        }
      });
      end = v.date.value > ctx.state.today ? ctx.state.today : end || ctx.state.today;
      if (v.date.value > end || v.date.value < shiftDay(end, 1 - length)) end = v.date.value;
      selected = v.date.value;
      historyDate = "";
      if (saved == null ? void 0 : saved.cloudPending) {
        ctx.toast(saved.offlineSaved ? "Saved on this device. Reconnect to back up." : "Session saved on this device");
        await ctx.refresh(true).catch(() => {
        });
      } else {
        await ctx.refresh(true);
        ctx.toast("Session saved");
      }
    }
  );
  const voiceChange = attachVoice(form, ctx, entry);
  const imageChange = attachImages(form, ctx, entry);
  (_c = form.querySelector("[data-remove]")) == null ? void 0 : _c.addEventListener("click", () => {
    ctx.openDialog(
      "Delete session?",
      `<p>${ctx.escape(entry.type)} \xB7 ${dShort(entry.start.slice(0, 10))} \xB7 ${entry.start.slice(11, 16)} \xB7 ${duration(entry.minutes)}</p><button class="btn primary">Delete session</button>`,
      async () => {
        const deleted = await ctx.api("/api/practice/delete", {
          method: "POST",
          body: { id: entry.id, version: entry.version }
        });
        if (deleted == null ? void 0 : deleted.cloudPending) {
          ctx.toast("Session deleted on this device");
          await ctx.refresh(true).catch(() => {
          });
        } else {
          await ctx.refresh(true);
          ctx.toast("Session deleted");
        }
      }
    );
  });
}
function sessionRow(entry, ctx, segment, day) {
  var _a;
  const finish = wallMinute(entry.instant + entry.minutes * 6e4);
  const from = segment ? clock(segment.startInstant) : entry.start.slice(11, 16);
  const until = segment ? segment.endInstant === day.until ? "24:00" : clock(segment.endInstant) : finish.slice(11, 16);
  const overnight = !segment && finish.slice(0, 10) !== entry.start.slice(0, 10);
  const minutes = segment && segment.minutes !== entry.minutes ? duration(segment.minutes) + " of " + duration(entry.minutes) : duration(entry.minutes);
  return `<li class="session-row"><div><span class="session-time">${from} \u2013 ${until}${overnight ? " (+1 day)" : ""}</span><span class="session-meta">${entry.conflictCopy ? "Preserved conflict copy \xB7 " : ""}${ctx.escape(entry.type)} \xB7 ${minutes}</span>${entry.notes ? `<p class="session-note">${ctx.escape(entry.notes)}</p>` : ""}${entry.audio ? `<button type="button" class="btn voice-listen" data-listen="${entry.id}">Play voice note</button>` : ""}${((_a = entry.images) == null ? void 0 : _a.length) ? `<button type="button" class="btn voice-listen" data-images="${entry.id}">View ${entry.images.length} ${entry.images.length === 1 ? "image" : "images"}</button>` : ""}</div><button class="icon-btn" data-edit="${entry.id}" aria-label="Edit ${entry.type} session at ${entry.start.slice(11, 16)}">${icon("edit")}</button></li>`;
}
function dayTimeline(day) {
  const percent = (instant) => 100 * (instant - day.from) / (day.until - day.from);
  const blocks = day.sessions.map(
    (s) => `<i style="left:${percent(s.startInstant)}%;width:${percent(s.endInstant) - percent(s.startInstant)}%"></i>`
  ).join("");
  const ticks = [0, 6, 12, 18, 24].map((h) => {
    const label = String(h).padStart(2, "0") + ":00";
    const at = h === 24 ? day.until : aucklandEpoch(day.date + "T" + label);
    return `<span style="left:${percent(at)}%">${label}</span>`;
  }).join("");
  return `<div aria-hidden="true" class="day-timeline"><div>${blocks}</div><div>${ticks}</div></div>`;
}
function history(ctx) {
  const entries = historyDate ? ctx.entries.filter((s) => s.start.startsWith(historyDate)) : ctx.entries;
  let last = "", html = "";
  for (const entry of entries.slice(0, historyLimit)) {
    const day = entry.start.slice(0, 10);
    if (day !== last) {
      if (last) html += "</ul></section>";
      html += `<section class="panel history-day"><h3>${dLong(day)}</h3><ul class="session-list">`;
      last = day;
    }
    html += sessionRow(entry, ctx);
  }
  if (last) html += "</ul></section>";
  return `<div class="practice-section-head"><h2>Session history</h2><label class="date-filter">Date <input aria-label="Filter history by date" type="date" value="${historyDate}">${historyDate ? '<button data-act="clear" class="btn">Clear</button>' : ""}</label></div>
    ${html || '<p class="panel muted">No sessions recorded' + (historyDate ? " on this date" : "") + ".</p>"}${entries.length > historyLimit ? '<button class="btn more-sessions" data-act="more">Show more</button>' : ""}`;
}
function dashboard(ctx) {
  const today = ctx.state.today;
  const endDate = end || today, s = summarize(ctx.entries, endDate, length);
  const days = s.days, first = days[0].date;
  const day = days.find((d) => d.date === selected) || days.filter((d) => d.minutes).at(-1) || days.at(-1);
  selected = day.date;
  const rawMax = Math.max(...days.map((d) => d.minutes), 30), scale = rawMax <= 60 ? 15 : rawMax <= 180 ? 30 : 60;
  const max = Math.ceil(rawMax / scale) * scale;
  return `<div class="practice-section-head"><h2>Practice dashboard</h2>
    <div class="period-controls"><div class="segmented">${[7, 30].map((n) => `<button aria-pressed="${n === length}" data-range="${n}">${n} days</button>`).join("")}</div>
    <div class="arrows"><button class="icon-btn" aria-label="Previous period" data-act="prev">${icon("previous")}</button><button class="icon-btn" aria-label="Next period" data-act="next" ${endDate >= today ? "disabled" : ""}>${icon("next")}</button></div></div></div>
    <section class="panel practice-summary"><div class="summary-stats"><div><span>Total practice</span><strong>${duration(s.total)}</strong></div><div><span>Sessions</span><strong>${s.count}</strong></div><div><span>Days practised</span><strong>${s.active}</strong></div></div>
      <div class="chart-head"><h3>Daily practice</h3><span>${dShort(first)} \u2013 ${dayLabel(endDate, { day: "numeric", month: "short", year: "numeric" })}</span></div>
      <div class="chart-scroll"><div class="daily-chart ${length === 30 ? "long-chart" : ""}"><div aria-hidden="true" class="axis"><span>${max}m</span><span>${max / 2}m</span><span>0</span></div>
      <div class="bars" style="--days:${length}">${days.map(
    (d, i) => `<button data-day="${d.date}" class="day-bar" aria-pressed="${d.date === selected}" aria-label="${dLong(d.date)}, ${duration(d.minutes)}" title="${dShort(d.date)} \xB7 ${duration(d.minutes)}">
        <span class="bar-area"><span class="bar-stick" style="height:${Math.min(100, 100 * d.minutes / max)}%">${length === 7 && d.minutes ? `<span>${d.minutes}m</span>` : ""}</span></span>
        <span class="day-label">${length === 7 ? dayLabel(d.date, { weekday: "short" }) : Number(d.date.slice(-2))}</span></button>`
  ).join("")}</div></div></div></section>
    <div class="practice-detail-grid"><section class="panel day-detail"><div class="chart-head"><div><p class="eyebrow">Session times</p><h3>${dayLabel(day.date, { weekday: "long", day: "numeric", month: "short" })}</h3></div><span>${duration(day.minutes)}</span></div>
    ${day.sessions.length ? dayTimeline(day) + `<ul class="session-list">${day.sessions.map((v) => sessionRow(v.session, ctx, v, day)).join("")}</ul>` : '<p class="quiet-empty">No sessions recorded on this day.</p>'}</section>
    <section class="panel type-summary"><p class="eyebrow">Selected period</p><h3>Practice by type</h3>${types.map((t) => `<div class="type-line"><div><span>${t}</span><span>${duration(s.byType[t])}</span></div><div class="type-track"><i style="width:${s.total ? 100 * s.byType[t] / s.total : 0}%"></i></div></div>`).join("")}</section></div>`;
}
export function renderPractice(root, ctx) {
  var _a, _b;
  root.className = "app-page practice-view";
  root.innerHTML = `<header class="practice-hero"><div><p class="eyebrow">${icon("lock")} Private \xB7 ${ctx.escape(ctx.user)}</p><h1>Practice log</h1></div><button class="btn primary" data-act="add">${icon("plus")} Log session</button></header>
    <div class="practice-tabs" role="group" aria-label="Practice view"><button data-tab="dashboard" aria-pressed="${tab === "dashboard"}">${icon("chart")}Dashboard</button><button data-tab="history" aria-pressed="${tab === "history"}">${icon("history")}History</button><button data-tab="backups" aria-pressed="${tab === "backups"}">${icon("lock")}Backups</button></div>
    ${((_a = ctx.state.sample) == null ? void 0 : _a.journalCloud) ? '<div class="actions" data-journal-cloud><p class="muted" role="status">Checking cloud backup\u2026</p><button class="btn" type="button" hidden>Retry backup</button></div>' : ""}
    ${tab === "dashboard" ? dashboard(ctx) : tab === "history" ? history(ctx) : "<div data-backups></div>"}`;
  for (const b of root.querySelectorAll("button[data-act],button[data-edit],button[data-tab],button[data-day],button[data-range],button[data-listen],button[data-images]"))
    b.addEventListener("click", () => {
      var _a2;
      if (b.dataset.act === "add") {
        editSession(ctx);
        return;
      }
      if (b.dataset.edit) {
        editSession(
          ctx,
          ctx.entries.find((e) => e.id === Number(b.dataset.edit))
        );
        return;
      }
      if (b.dataset.images) {
        viewImages(
          ctx,
          ctx.entries.find((e) => e.id === Number(b.dataset.images))
        );
        return;
      }
      if (b.dataset.listen) {
        listenToSession(
          ctx,
          ctx.entries.find((e) => e.id === Number(b.dataset.listen))
        );
        return;
      }
      if (b.dataset.tab) tab = b.dataset.tab;
      if (b.dataset.range) {
        length = Number(b.dataset.range);
        selected = null;
      }
      if (b.dataset.day) selected = b.dataset.day;
      if (b.dataset.act === "prev" || b.dataset.act === "next") {
        end = shiftDay(end || ctx.state.today, (b.dataset.act === "prev" ? -1 : 1) * length);
        if (end > ctx.state.today) end = ctx.state.today;
        selected = null;
      }
      if (b.dataset.act === "clear") historyDate = "";
      if (b.dataset.act === "more") historyLimit += 25;
      renderPractice(root, ctx);
      const selector = b.dataset.day ? '[data-day="' + b.dataset.day + '"]' : b.dataset.tab ? '[data-tab="' + b.dataset.tab + '"]' : b.dataset.range ? '[data-range="' + b.dataset.range + '"]' : null;
      if (selector) (_a2 = root.querySelector(selector)) == null ? void 0 : _a2.focus({ preventScroll: true });
    });
  (_b = root.querySelector(".date-filter input")) == null ? void 0 : _b.addEventListener("change", (e) => {
    historyDate = e.target.value;
    historyLimit = 25;
    renderPractice(root, ctx);
  });
  const scroller = root.querySelector(".chart-scroll"), active = root.querySelector(".day-bar[aria-pressed=true]");
  if (scroller && active && scroller.scrollWidth > scroller.clientWidth) {
    const gap = active.getBoundingClientRect().right - scroller.getBoundingClientRect().right;
    if (gap > 0) scroller.scrollLeft += gap + 12;
  }
  if (tab === "backups") backupControls(root.querySelector("[data-backups]"), ctx);
  bindCloud(root, ctx);
}
