import { appRoot } from "./app-path.js?v=e5f92831381c";
const getSettings = (ctx) => ctx.api("/api/push");
const submit = (ctx, action, body = {}) => ctx.api("/api/push/" + action, { method: "POST", body });
const selected = (a, b) => a === b ? " selected" : "";
const checked = (v) => v ? " checked" : "";
const supportsPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
async function appRegistration() {
  const registration = await navigator.serviceWorker.getRegistration(appRoot.href);
  return (registration == null ? void 0 : registration.scope) === appRoot.href ? registration : null;
}
async function setBinding(binding) {
  if (!("serviceWorker" in navigator)) return;
  const reg = await appRegistration();
  const worker = reg == null ? void 0 : reg.active;
  if (worker) worker.postMessage({ type: "push-binding", binding });
}
export async function syncPushBinding(ctx) {
  if (!supportsPush()) return;
  const state = await getSettings(ctx);
  if (!state.binding) {
    await setBinding(null);
    return;
  }
  const registration = await appRegistration();
  const local = registration && await registration.pushManager.getSubscription();
  if (local && state.configured && Notification.permission === "granted" && local.endpoint !== state.endpoint) {
    const renewed = await submit(ctx, "subscribe", { subscription: local.toJSON() });
    await setBinding(renewed.binding);
  } else {
    await setBinding((local == null ? void 0 : local.endpoint) === state.endpoint ? state.binding : null);
  }
}
export async function clearPushBinding() {
  await setBinding(null);
}
function vapidBytes(key) {
  const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - key.length % 4) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function cookFields(p) {
  return `<label class="field">Cooking reminder<select name="cookMode">
    <option value="relative"${selected(p.cookMode, "relative")}>Before the meal</option>
    <option value="clock"${selected(p.cookMode, "clock")}>At a clock time</option>
    <option value="off"${selected(p.cookMode, "off")}>Off</option></select></label>
    <label class="field" data-cook="relative">Minutes before meal<input name="cookLead" type="number" required min="0" max="1440" value="${p.cookLead}"></label>
    <label class="field" data-cook="clock">Auckland time<input name="cookClock" type="time" required value="${p.cookClock}"></label>
    <p class="muted" data-cook="relative">Moves with the meal time.</p>
    <p class="muted" data-cook="clock">Stays at this time if the meal moves.</p>`;
}
function wireCookFields() {
  var _a;
  const form = (_a = document.querySelector('dialog[open] [name="cookMode"]')) == null ? void 0 : _a.form;
  if (!form) return;
  const update = () => {
    for (const element of form.querySelectorAll("[data-cook]")) {
      element.hidden = element.dataset.cook !== form.elements.cookMode.value;
      const input = element.querySelector("input");
      if (input) input.disabled = element.hidden;
    }
  };
  form.elements.cookMode.addEventListener("change", update);
  update();
}
function prefsFields(p) {
  var _a, _b;
  return cookFields(p) + `
    <label class="field">Meal cleaning <span class="muted">Minutes before meal \xB7 leave blank for off</span>
      <input name="cleanLead" type="number" min="0" max="1440" value="${(_a = p.cleanLead) != null ? _a : ""}"></label>
    <label class="field">House cleaning <span class="muted">Auckland time \xB7 leave blank for off</span>
      <input name="houseClock" type="time" value="${(_b = p.houseClock) != null ? _b : ""}"></label>
    <label class="field"><span><input name="events" type="checkbox"${checked(p.events)}> Event notifications</span></label>
    <label class="field"><span><input name="announcements" type="checkbox"${checked(p.announcements)}> Announcements</span></label>
    <label class="field"><span><input name="changes" type="checkbox"${checked(p.changes)}> Schedule and assignment changes</span></label>`;
}
function cookValues(form, previous) {
  return {
    cookMode: form.elements.cookMode.value,
    cookClock: form.elements.cookClock.value || previous.cookClock,
    cookLead: form.elements.cookLead.value === "" ? previous.cookLead : Number(form.elements.cookLead.value)
  };
}
function allValues(form, p) {
  const f = form.elements;
  return {
    ...cookValues(form, p),
    cleanLead: f.cleanLead.value === "" ? null : Number(f.cleanLead.value),
    houseClock: f.houseClock.value || null,
    events: f.events.checked,
    announcements: f.announcements.checked,
    changes: f.changes.checked
  };
}
export async function editCookReminder(ctx, id) {
  try {
    const state = await getSettings(ctx);
    const prefs = { ...state.prefs, ...state.overrides[id] };
    const reset = state.overrides[id] ? '<button class="btn" type="submit" value="reset" formnovalidate>Use my default</button>' : "";
    ctx.openDialog(
      "Meal reminder",
      cookFields(prefs) + reset + '<button class="btn primary" type="submit">Save reminder</button>',
      async (form, button) => {
        await submit(ctx, "override", {
          duty: id,
          prefs: (button == null ? void 0 : button.value) === "reset" ? {} : cookValues(form, prefs)
        });
        ctx.closeDialog();
      }
    );
    wireCookFields();
  } catch (e) {
    ctx.toast(e.message);
  }
}
export async function editRetreatPushDefaults(ctx) {
  try {
    const { defaults: p } = await getSettings(ctx);
    const version = ctx.state.settings.version;
    ctx.openDialog(
      "Retreat notification defaults",
      prefsFields(p) + '<button class="btn primary" type="submit">Save defaults</button>',
      async (form) => {
        await ctx.mutate("settings.save", { version, notificationDefaults: allValues(form, p) });
        ctx.closeDialog();
      }
    );
    wireCookFields();
  } catch (e) {
    ctx.toast(e.message);
  }
}
function personalDialog(container, ctx, state) {
  const reset = state.personal ? '<button class="btn" type="submit" value="reset" formnovalidate>Use retreat defaults</button>' : "";
  ctx.openDialog(
    "My reminders",
    prefsFields(state.prefs) + reset + '<button class="btn primary" type="submit">Save preferences</button>',
    async (form, button) => {
      await submit(ctx, "preferences", {
        prefs: (button == null ? void 0 : button.value) === "reset" ? {} : allValues(form, state.prefs)
      });
      ctx.closeDialog();
      await renderNotifications(container, ctx);
    }
  );
  wireCookFields();
}
export async function renderNotifications(container, ctx) {
  var _a, _b;
  container.classList.add("panel", "settings-access");
  container.innerHTML = '<h2>Scheduled notifications</h2><p class="muted">Checking this device\u2026</p>';
  try {
    let button = function(label, fn) {
      const b = document.createElement("button");
      b.className = "btn";
      b.type = "button";
      b.textContent = label;
      b.onclick = async () => {
        b.disabled = true;
        try {
          await fn();
        } catch (e) {
          ctx.toast(e.message || "Could not update notifications.");
        } finally {
          b.disabled = false;
        }
      };
      area.append(b);
    };
    const state = await getSettings(ctx);
    const supported = supportsPush();
    const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    const needsInstall = appleMobile && !(navigator.standalone || matchMedia("(display-mode: standalone)").matches);
    const reg = supported ? await appRegistration() : null;
    const local = reg && await reg.pushManager.getSubscription();
    const enabled = Boolean(
      state.binding && (local == null ? void 0 : local.endpoint) === state.endpoint && Notification.permission === "granted"
    );
    let status = enabled ? "On for this device" : "Off for this device";
    if ((_a = ctx.state.sample) == null ? void 0 : _a.localOnly) status = "Scheduled reminders are simulated in the test retreat.";
    else if (!state.configured) status = "Scheduled meal and chore notifications are unavailable on this site.";
    else if (needsInstall)
      status = "On iPhone or iPad, use Share \u2192 Add to Home Screen. Open the installed app to enable notifications.";
    else if (!supported) status = "This browser does not support web push.";
    else if (Notification.permission === "denied")
      status = "Notifications are blocked. Allow them in your device or browser settings.";
    const available = !((_b = ctx.state.sample) == null ? void 0 : _b.localOnly) && state.configured && supported && !needsInstall && Notification.permission !== "denied";
    container.innerHTML = '<h2>Scheduled notifications</h2><p class="muted" aria-live="polite"></p><div class="actions"></div>';
    container.querySelector("p").textContent = status;
    const area = container.querySelector(".actions");
    if (available && !enabled)
      button("Enable on this device", async () => {
        var _a2;
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission !== "granted") {
          await renderNotifications(container, ctx);
          return;
        }
        const registration = await navigator.serviceWorker.ready;
        if (registration.scope !== appRoot.href) throw new Error("Reopen the retreat app to enable notifications.");
        let subscription = await registration.pushManager.getSubscription();
        const key = vapidBytes(state.publicKey);
        const oldKey = (_a2 = subscription == null ? void 0 : subscription.options) == null ? void 0 : _a2.applicationServerKey;
        if (oldKey && new Uint8Array(oldKey).some((v, i) => v !== key[i])) {
          await subscription.unsubscribe();
          subscription = null;
        }
        const subscribe = () => registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        if (!subscription) subscription = await subscribe();
        let linked;
        try {
          linked = await submit(ctx, "subscribe", { subscription: subscription.toJSON() });
        } catch (e) {
          if (e.status !== 409) throw e;
          await subscription.unsubscribe();
          linked = await submit(ctx, "subscribe", { subscription: (await subscribe()).toJSON() });
        }
        await setBinding(linked.binding);
        await renderNotifications(container, ctx);
      });
    if (enabled) {
      if (available)
        button("Test notification", async () => {
          await submit(ctx, "test");
          ctx.toast("Test notification queued.");
        });
      button("Turn off on this device", async () => {
        await submit(ctx, "unsubscribe");
        await clearPushBinding();
        await local.unsubscribe();
        await renderNotifications(container, ctx);
      });
    }
    button("My reminders", () => personalDialog(container, ctx, state));
  } catch (e) {
    container.innerHTML = '<h2>Scheduled notifications</h2><p role="status"></p>';
    container.querySelector("p").textContent = e.message;
  }
}
