import { appRoot, appURL } from "./app-path.js?v=461bad0fbe2b";
const storageKey = (name) => "retreat-arrival:" + appRoot.pathname + ":" + name;
const toRad = (degrees) => degrees * Math.PI / 180;
export function distanceMetres(a, b) {
  const lat = toRad(b.latitude - a.latitude), lon = toRad(b.longitude - a.longitude);
  const h = Math.sin(lat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(lon / 2) ** 2;
  return 12742e3 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function houseBoundary(coords, house) {
  if (!coords || !house || ![coords, house].every((p) => Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90 && Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180) || !Number.isFinite(house.radius) || house.radius <= 0 || !Number.isFinite(coords.accuracy) || coords.accuracy < 0 || coords.accuracy > house.radius)
    return "uncertain";
  const distance = distanceMetres(coords, house);
  if (distance + coords.accuracy <= house.radius) return "inside";
  if (distance - coords.accuracy > house.radius * 1.25) return "outside";
  return "uncertain";
}
const freshFor = 6e4;
const gracePeriod = 5 * 6e4;
const volatilePrefs = /* @__PURE__ */ new Map();
let latest, refreshedAt = 0, watch, fix, prompt, previous, retiredNotice;
let errorMessage = "";
function preferences(name) {
  if (volatilePrefs.has(name)) return volatilePrefs.get(name);
  try {
    return JSON.parse(localStorage.getItem(storageKey(name))) || {};
  } catch {
    return {};
  }
}
function save(name, prefs) {
  try {
    localStorage.setItem(storageKey(name), JSON.stringify(prefs));
    volatilePrefs.delete(name);
  } catch {
    volatilePrefs.set(name, prefs);
  }
}
function settingsChanged() {
  window.dispatchEvent(new Event("retreat-roster-reminders-change"));
}
function message(value) {
  if (errorMessage === value) return;
  errorMessage = value;
  settingsChanged();
}
export function rosterReminderSettings(name) {
  const p = preferences(name);
  return {
    enabled: !!p.enabled,
    arrivalOnly: !!p.enabled && !p.bothDirections,
    notifications: !!p.notifications,
    message: errorMessage
  };
}
const notificationTag = (name) => "roster-check-" + name;
async function registration() {
  const sw = navigator.serviceWorker;
  const reg = sw && await sw.getRegistration(appRoot.href);
  return (reg == null ? void 0 : reg.scope) === appRoot.href ? reg : null;
}
async function closeNotification(name, eventId) {
  var _a;
  try {
    const reg = await registration();
    const notices = reg && await reg.getNotifications({ tag: notificationTag(name) });
    for (const n of notices || []) if (!eventId || ((_a = n.data) == null ? void 0 : _a.id) === eventId) n.close();
  } catch {
  }
}
function clearEpisode(name, prefs) {
  if (!prefs.dismissed && !prefs.notified && !prefs.graceUntil && !prefs.leavingUntil) return;
  if (prefs.notified) closeNotification(name, prefs.notified);
  save(name, { ...prefs, dismissed: false, notified: null, graceUntil: 0, leavingUntil: 0 });
}
function hide() {
  prompt = null;
  const banner = document.getElementById("arrival-prompt");
  banner.hidden = true;
  banner.querySelector("[data-arrived]").onclick = null;
  banner.querySelector("[data-later]").onclick = null;
}
function retireNotice() {
  const name = latest == null ? void 0 : latest.user, id = name && preferences(name).notified;
  if (id && id !== retiredNotice) {
    retiredNotice = id;
    closeNotification(name, id);
  }
}
function invalidateFix() {
  fix = null;
  if (!(prompt == null ? void 0 : prompt.manual)) hide();
  retireNotice();
}
function stop() {
  const old = watch;
  watch = fix = null;
  if ((old == null ? void 0 : old.id) != null) navigator.geolocation.clearWatch(old.id);
}
export function pauseArrival() {
  stop();
  hide();
  retireNotice();
  latest = null;
  refreshedAt = 0;
}
export function clearArrival() {
  pauseArrival();
  previous = null;
  message("");
}
export function setRosterReminders(ctx, enabled) {
  if (!ctx.isCurrent()) return;
  save(ctx.user, {
    enabled: !!enabled,
    bothDirections: true,
    notifications: !!enabled && !!preferences(ctx.user).notifications
  });
  if (!enabled) {
    stop();
    hide();
    closeNotification(ctx.user);
  }
  message("");
  settingsChanged();
  if (latest == null ? void 0 : latest.isCurrent()) monitor();
}
export function setRosterNotifications(ctx, enabled) {
  var _a;
  if (!ctx.isCurrent()) return;
  const p = preferences(ctx.user);
  const allowed = enabled && p.enabled && ((_a = window.Notification) == null ? void 0 : _a.permission) === "granted";
  save(ctx.user, { ...p, notifications: !!allowed, notified: null });
  if (!allowed) closeNotification(ctx.user);
  settingsChanged();
  if (latest == null ? void 0 : latest.isCurrent()) monitor();
}
const personIn = (state, name) => {
  var _a, _b;
  return (_b = (_a = state == null ? void 0 : state.people) == null ? void 0 : _a.find((row) => row.name === name)) == null ? void 0 : _b.status;
};
const opposite = (direction) => direction === "in" ? "out" : "in";
function currentRoster() {
  return (latest == null ? void 0 : latest.isCurrent()) && !latest.state.presenceUnavailable && !document.hidden && navigator.onLine !== false && Date.now() - refreshedAt <= freshFor;
}
async function notify(ctx, direction, prefs) {
  var _a;
  if (!prefs.notifications || ((_a = window.Notification) == null ? void 0 : _a.permission) !== "granted" || prefs.notified) return;
  const id = direction + "-" + Array.from(crypto.getRandomValues(new Uint32Array(2))).join("-");
  save(ctx.user, { ...prefs, notified: id });
  const pending = () => preferences(ctx.user).notified === id && ctx.isCurrent() && retiredNotice !== id;
  try {
    const reg = await registration();
    if (!pending()) return;
    if (!reg || !currentRoster() || (prompt == null ? void 0 : prompt.direction) !== direction) {
      save(ctx.user, { ...preferences(ctx.user), notified: null });
      return;
    }
    await reg.showNotification("Retreat roster", {
      body: direction === "in" ? "Back at the house? Your roster still says Out." : "Away from the house? Your roster still says In.",
      tag: notificationTag(ctx.user),
      icon: appURL("icon-192.png").href,
      data: { view: "roster", id }
    });
    if (!pending() || !latest) await closeNotification(ctx.user, id);
  } catch {
    if (pending()) message("System notifications are unavailable. Reminders will appear in the app.");
  }
}
function show(ctx, direction, manual = false) {
  if (!currentRoster()) return;
  const banner = document.getElementById("arrival-prompt");
  if (!prompt || prompt.name !== ctx.user || prompt.direction !== direction || prompt.manual !== manual) {
    const entry = { name: ctx.user, direction, manual };
    prompt = entry;
    const confirm = banner.querySelector("[data-arrived]");
    banner.querySelector("strong").textContent = direction === "in" ? "Back at the house? Your roster says Out." : "Left the house? Your roster says In.";
    confirm.textContent = direction === "in" ? "I\u2019m in" : "I\u2019m out";
    confirm.disabled = false;
    banner.hidden = false;
    confirm.onclick = async () => {
      confirm.disabled = true;
      try {
        const { user, state } = await ctx.api("/api/state");
        if (prompt !== entry || !ctx.isCurrent() || user !== ctx.user) return;
        if ((state == null ? void 0 : state.presenceUnavailable) || navigator.onLine === false) throw new Error("Reconnect to check the latest roster.");
        if (personIn(state, user) !== opposite(direction)) {
          hide();
          await ctx.refresh();
          return;
        }
        await ctx.mutate("presence.set", { status: direction });
        if (ctx.isCurrent()) {
          if (prompt === entry) hide();
          ctx.toast(direction === "in" ? "You\u2019re checked in." : "You\u2019re checked out.");
        }
      } catch (err) {
        if (ctx.isCurrent()) ctx.toast(err.message);
      } finally {
        if (prompt === entry) confirm.disabled = false;
      }
    };
    banner.querySelector("[data-later]").onclick = () => {
      const p = preferences(ctx.user);
      save(ctx.user, { ...p, dismissed: direction });
      closeNotification(ctx.user, p.notified);
      hide();
    };
  }
  if (!manual) notify(ctx, direction, preferences(ctx.user));
}
function evaluate() {
  if (!currentRoster() || !fix || Date.now() - fix.time > freshFor || fix.zone === "uncertain") {
    invalidateFix();
    return;
  }
  const ctx = latest;
  let prefs = preferences(ctx.user);
  const direction = fix.zone === "inside" ? "in" : "out";
  const status = personIn(ctx.state, ctx.user);
  if (status === direction) {
    clearEpisode(ctx.user, prefs);
    if (!(prompt == null ? void 0 : prompt.manual)) hide();
    return;
  }
  if (prefs.notified && !prefs.notified.startsWith(direction + "-") || typeof prefs.dismissed === "string" && prefs.dismissed !== direction) {
    clearEpisode(ctx.user, prefs);
    prefs = preferences(ctx.user);
  }
  if (status !== opposite(direction) || (prompt == null ? void 0 : prompt.manual) || !prefs.enabled || !prefs.bothDirections && direction === "out" || prefs.dismissed === direction || direction === "in" && prefs.dismissed === true || (prefs.graceUntil || prefs.leavingUntil || 0) > Date.now()) return;
  show(ctx, direction);
}
function monitor() {
  var _a;
  const ctx = latest;
  if (!ctx) return;
  const p = preferences(ctx.user), house = (_a = ctx.state.settings) == null ? void 0 : _a.houseLocation;
  const status = personIn(ctx.state, ctx.user);
  if (!currentRoster() || !p.enabled || !house || !navigator.geolocation || !["in", "out"].includes(status) || !p.bothDirections && status !== "out") {
    stop();
    if (!(prompt == null ? void 0 : prompt.manual)) hide();
    return;
  }
  const signature = JSON.stringify([ctx.user, house.latitude, house.longitude, house.radius]);
  if ((watch == null ? void 0 : watch.signature) === signature) {
    evaluate();
    return;
  }
  if (watch) {
    clearEpisode(ctx.user, p);
    if (!(prompt == null ? void 0 : prompt.manual)) hide();
  }
  stop();
  const active = { signature };
  watch = active;
  try {
    active.id = navigator.geolocation.watchPosition((position) => {
      if (watch !== active) return;
      if (!currentRoster()) {
        invalidateFix();
        return;
      }
      const zone = houseBoundary(position.coords, house);
      const time = position.timestamp;
      if (!Number.isFinite(time) || time > Date.now() + 1e3 || Date.now() - time > freshFor) {
        if (!fix || Date.now() - fix.time > freshFor) invalidateFix();
        return;
      }
      if (fix && time < fix.time) return;
      fix = { zone, time };
      message(zone === "uncertain" ? "Waiting for a more precise location near the boundary." : "");
      evaluate();
    }, (error) => {
      if (watch !== active) return;
      invalidateFix();
      if (error.code === 1) {
        setRosterReminders(ctx, false);
        message("Location access is off in this browser\u2019s permissions.");
      } else message("Waiting for your device to get a location fix.");
    }, { enableHighAccuracy: true, maximumAge: 15e3, timeout: 3e4 });
  } catch {
    stop();
    message("Location is unavailable in this browser.");
  }
}
export function syncArrival(ctx) {
  if (!ctx.isCurrent()) return;
  if (ctx.state.presenceUnavailable || navigator.onLine === false) {
    pauseArrival();
    return;
  }
  latest = ctx;
  refreshedAt = Date.now();
  if (!previous || previous.user !== ctx.user) retireNotice();
  const status = personIn(ctx.state, ctx.user);
  if ((previous == null ? void 0 : previous.user) === ctx.user && previous.status !== status) {
    const p = preferences(ctx.user);
    if (p.notified) closeNotification(ctx.user, p.notified);
    if (p.enabled) save(ctx.user, { ...p, dismissed: false, notified: null, graceUntil: Date.now() + gracePeriod });
    hide();
  }
  previous = { user: ctx.user, status };
  const direction = location.hash === "#check-in" ? "in" : location.hash === "#check-out" ? "out" : "";
  if (direction && !document.hidden) {
    history.replaceState(history.state, "", appURL("#house"));
    if (status === opposite(direction)) show(ctx, direction, true);
    else ctx.toast(status === direction ? "Your roster already says " + (direction === "in" ? "In." : "Out.") : "Your roster status is unknown. Choose In or Out on the house page.");
  }
  monitor();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop();
    hide();
    refreshedAt = 0;
  } else retireNotice();
});
window.addEventListener("pagehide", () => {
  stop();
  hide();
  refreshedAt = 0;
});
window.addEventListener("storage", (event) => {
  if (latest && (event.key === null || event.key === storageKey(latest.user))) {
    settingsChanged();
    if (!preferences(latest.user).enabled || preferences(latest.user).dismissed === (prompt == null ? void 0 : prompt.direction)) hide();
    monitor();
  }
});
export function renderArrivalSettings(parent, ctx) {
  const house = ctx.state.settings.houseLocation;
  const section = document.createElement("section");
  section.className = "panel settings-access roster-reminders";
  section.setAttribute("data-roster-reminders", "");
  section.innerHTML = `<h2>Roster location reminders</h2>
    <p>Get a nudge to check out when you leave and the roster says In, or to check in when you return and it says Out. Your location stays on this device. You confirm each roster change.</p>
    <p data-arrival-info role="status"></p>
    <div class="actions"><button type="button" class="btn" data-arrival-enable></button>
      <button type="button" class="btn" data-arrival-upgrade hidden>Add departure reminders</button>
      ${ctx.user === "Niffe" ? '<button type="button" class="btn" data-house-location>Set house location</button>' : ""}</div>
    <div data-roster-notifications hidden><p data-notification-info role="status"></p>
      <button type="button" class="btn" data-notification-toggle></button></div>
    <details data-roster-guide="background"><summary>When your phone is locked or the app is closed</summary>
      <p>Location checks pause while the retreat app is in the background. For locked-phone reminders, set up an arrival and a departure rule in your phone\u2019s automation app. You can turn those rules off there after the retreat.</p>
      ${ctx.rosterStatusURL ? phoneAutomationGuide : "<p>Your phone can alert at each crossing. Opening the matching link checks the roster before asking you to confirm.</p>"}
      <p data-house-point></p>
      <div class="actions"><a class="btn" data-check-link>Arrival check-in link</a><a class="btn" data-check-out-link>Departure check-out link</a></div></details>`;
  parent.append(section);
  if (guideOwner !== ctx.user) {
    guideOwner = ctx.user;
    openGuideSections.clear();
  }
  for (const details of section.querySelectorAll("[data-roster-guide]"))
    details.open = openGuideSections.has(details.dataset.rosterGuide);
  new MutationObserver((changes) => {
    if (!section.isConnected || !ctx.isCurrent()) return;
    for (const { target } of changes) {
      const key = target.dataset.rosterGuide;
      if (target.open) openGuideSections.add(key);
      else openGuideSections.delete(key);
    }
  }).observe(section, { subtree: true, attributes: true, attributeFilter: ["open"] });
  section.querySelector("[data-check-link]").href = appURL("#check-in").href;
  section.querySelector("[data-check-out-link]").href = appURL("#check-out").href;
  const point = section.querySelector("[data-house-point]");
  if (house) point.textContent = `Use the house coordinates ${house.latitude}, ${house.longitude} and a radius of ${house.radius} metres.`;
  else point.hidden = true;
  if (ctx.rosterStatusURL) {
    const statusURL = section.querySelector("[data-status-url]");
    statusURL.value = ctx.rosterStatusURL;
    section.querySelector("[data-copy-status]").onclick = async () => {
      try {
        await navigator.clipboard.writeText(statusURL.value);
        ctx.toast("Roster status URL copied.");
      } catch {
        statusURL.focus();
        statusURL.select();
        ctx.toast("Copy the selected roster status URL.");
      }
    };
  }
  const info = section.querySelector("[data-arrival-info]");
  const toggle = section.querySelector("[data-arrival-enable]");
  const upgrade = section.querySelector("[data-arrival-upgrade]");
  const notificationArea = section.querySelector("[data-roster-notifications]");
  const notificationInfo = section.querySelector("[data-notification-info]");
  const notificationToggle = section.querySelector("[data-notification-toggle]");
  const canLocate = Boolean(house && navigator.geolocation);
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const needsInstall = appleMobile && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches;
  const canNotify = "Notification" in window && typeof Notification.requestPermission === "function" && "ServiceWorkerRegistration" in window && "showNotification" in ServiceWorkerRegistration.prototype;
  section.refreshControls = () => {
    var _a, _b;
    const prefs = rosterReminderSettings(ctx.user);
    let status = "Off on this device. Turn on reminders and allow location while using the app.";
    if (prefs.enabled) status = prefs.arrivalOnly ? "Arrival reminders are on. Add departure reminders to check out too." : "On while the retreat app is visible on this device.";
    const ownStatus = (_b = (_a = ctx.state.people) == null ? void 0 : _a.find((person) => person.name === ctx.user)) == null ? void 0 : _b.status;
    if (prefs.enabled && (ctx.state.presenceUnavailable || navigator.onLine === false)) status = "Reminders are paused until the roster reconnects.";
    else if (prefs.enabled && !["in", "out"].includes(ownStatus)) status += " Choose In or Out on the house roster to start.";
    if (!house) status = "The organizer needs to set the house location before reminders can start.";
    else if (!navigator.geolocation) status = "This browser does not provide location updates.";
    if (prefs.message) status += " " + prefs.message;
    if (info.textContent !== status) info.textContent = status;
    toggle.hidden = !canLocate && !prefs.enabled;
    toggle.textContent = prefs.enabled ? "Turn off roster reminders" : "Enable roster reminders";
    upgrade.hidden = !(canLocate && prefs.enabled && prefs.arrivalOnly);
    notificationArea.hidden = !(canLocate && prefs.enabled);
    if (notificationArea.hidden) return;
    const permission = canNotify ? Notification.permission : "unavailable";
    const alertsOn = prefs.notifications && permission === "granted";
    let notificationStatus = alertsOn ? "Device notifications are on for roster reminders." : "Reminders appear in the app. You can also turn on device notifications.";
    if (needsInstall) notificationStatus = "For device notifications on iPhone or iPad, add the app to your Home Screen and open it there.";
    else if (!canNotify) notificationStatus = "This browser shows roster reminders inside the app.";
    else if (permission === "denied") notificationStatus = "Roster reminders appear in the app. To allow device notifications, change this site\u2019s notification permission in your browser or device settings.";
    if (notificationInfo.textContent !== notificationStatus) notificationInfo.textContent = notificationStatus;
    notificationToggle.hidden = needsInstall || !canNotify || permission === "denied";
    notificationToggle.textContent = alertsOn ? "Turn off roster notifications" : "Enable roster notifications";
  };
  function changeReminders(on) {
    try {
      setRosterReminders(ctx, on);
    } catch {
      ctx.toast("Could not save the reminder setting on this device.");
    }
    section.refreshControls();
  }
  toggle.onclick = () => changeReminders(!rosterReminderSettings(ctx.user).enabled);
  upgrade.onclick = () => changeReminders(true);
  notificationToggle.onclick = async () => {
    notificationToggle.disabled = true;
    try {
      const prefs = rosterReminderSettings(ctx.user);
      if (prefs.notifications && Notification.permission === "granted") setRosterNotifications(ctx, false);
      else {
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission === "granted" && ctx.isCurrent() && rosterReminderSettings(ctx.user).enabled) setRosterNotifications(ctx, true);
      }
    } catch {
      ctx.toast("Device notifications could not be enabled. Roster reminders still appear in the app.");
    } finally {
      notificationToggle.disabled = false;
      section.refreshControls();
    }
  };
  section.refreshControls();
  const edit = section.querySelector("[data-house-location]");
  if (edit)
    edit.onclick = () => {
      const val = (key) => {
        var _a;
        return ctx.escape((_a = house == null ? void 0 : house[key]) != null ? _a : "");
      };
      const f = ctx.openDialog(
        "House location",
        '<label class="field">Latitude<input type="number" step="any" min="-90" max="90" name="latitude" required value="' + val("latitude") + '"></label><label class="field">Longitude<input type="number" step="any" min="-180" max="180" name="longitude" required value="' + val("longitude") + '"></label><label class="field">House radius in metres<input type="number" step="1" min="50" max="1000" name="radius" required value="' + ((house == null ? void 0 : house.radius) || 150) + '"></label><div class="actions"><button class="btn primary">Save house location</button>' + (house ? '<button type="submit" class="btn" formnovalidate name="clear">Clear location</button>' : "") + "</div>",
        async (form, button) => {
          const houseLocation = (button == null ? void 0 : button.name) === "clear" ? null : Object.fromEntries(
            ["latitude", "longitude", "radius"].map((k) => [k, form.elements[k].valueAsNumber])
          );
          await ctx.mutate("settings.save", { version: ctx.state.settings.version, houseLocation });
        }
      );
      f.elements.latitude.focus();
    };
}
function refreshReminderControls() {
  var _a;
  (_a = document.querySelector("[data-roster-reminders]")) == null ? void 0 : _a.refreshControls();
}
window.addEventListener("retreat-roster-reminders-change", refreshReminderControls);
window.addEventListener("focus", refreshReminderControls);
let guideOwner;
const openGuideSections = /* @__PURE__ */ new Set();
const phoneAutomationGuide = `<label class="field">Your roster status URL<input type="url" data-status-url readonly spellcheck="false"></label>
  <button type="button" class="btn" data-copy-status>Copy status URL</button>
  <p>Use a fresh response from this URL each time. It returns your roster status as plain text. Your phone needs an internet connection to check it.</p>
  <dl class="roster-trigger-rules"><div><dt>Arrive</dt><dd>If the response is <code>out</code>, show \u201CCheck in at the retreat house\u201D.</dd></div>
    <div><dt>Leave</dt><dd>If the response is <code>in</code>, show \u201CCheck out of the retreat house\u201D.</dd></div></dl>
  <details data-roster-guide="ios"><summary>Set up on iPhone with Shortcuts</summary><ol>
    <li>In Shortcuts, create an automation with the <strong>Arrive</strong> trigger. Choose the retreat house and allow it to run automatically. Create a second automation for <strong>Leave</strong>.</li>
    <li>In each automation, add <strong>Get Contents of URL</strong>. Paste your roster status URL and use GET. Add <strong>Get Text from Input</strong> to read the response.</li>
    <li>Add <strong>If</strong> and compare the text with the exact value for that trigger above. Place <strong>Show Notification</strong> inside the matching branch. Leave <strong>Otherwise</strong> empty.</li>
    <li>Run each automation once to grant any requested permissions. When reminded, open the retreat app to confirm your status.</li>
  </ol><p><a href="https://support.apple.com/guide/shortcuts/apd8ebfc4e8e/ios" rel="noreferrer">Apple\u2019s guide to arrival and departure triggers</a></p></details>
  <details data-roster-guide="android"><summary>Set up on Android with Tasker</summary><ol>
    <li>In Tasker, make a <strong>Location</strong> profile at the house. Set the radius below and allow background location and notifications for Tasker.</li>
    <li>Use the entry task for arrival and the exit task for departure. In each, add <strong>HTTP Request</strong> with method GET and your roster status URL.</li>
    <li>Add <strong>Notify</strong> with the reminder text above. In its <strong>If</strong> setting, match <code>%http_data</code> to <code>out</code> for entry or <code>in</code> for exit. For a tap-through button, add a <strong>Browse URL</strong> notification action with the matching confirmation link below.</li>
  </ol><p><a href="https://tasker.joaoapps.com/userguide/en/loccontext.html" rel="noreferrer">Tasker\u2019s location profile guide</a></p></details>`;
