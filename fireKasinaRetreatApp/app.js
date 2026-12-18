var _a, _b, _c, _d, _e;
import { icon } from "./icons.js?v=5b0cbcc839cc";
import { boardUpdates } from "./board-updates.js?v=5b0cbcc839cc";
import { appRoot, appURL, storagePrefix } from "./app-path.js?v=5b0cbcc839cc";
import { renderShared, currentHouseItems } from "./shared.js?v=5b0cbcc839cc";
import { updateOutingNote } from "./outing-note.js?v=5b0cbcc839cc";
import { renderAlbum } from "./album.js?v=5b0cbcc839cc";
import { renderPreRetreat } from "./pre-retreat.js?v=5b0cbcc839cc";
import { renderUsefulInformation } from "./useful-information.js?v=5b0cbcc839cc";
import { renderRecipes } from "./recipes.js?v=5b0cbcc839cc";
import { attachAccountSettings } from "./account-settings.js?v=5b0cbcc839cc";
import { renderPractice, resetPracticeView } from "./practice.js?v=5b0cbcc839cc";
import { renderArrivalSettings, syncArrival, pauseArrival, clearArrival } from "./arrival.js?v=5b0cbcc839cc";
import { checkDailyBackup, clearBackupSession } from "./practice-backup.js?v=5b0cbcc839cc";
import { renderNotifications, syncPushBinding, clearPushBinding } from "./notifications.js?v=5b0cbcc839cc";
const main = document.querySelector("#main"), nav = document.querySelector("#navigation"), dialog = document.querySelector("#dialog");
const entryHTML = main.hasAttribute("data-entry-shell") ? main.innerHTML : "";
const notice = document.querySelector("#connection"), identity = document.querySelector("#identity");
const views = {
  house: "House",
  calendar: "Calendar",
  shopping: "Shopping",
  walks: "Raboon\u2019s walks",
  practice: "Practice log",
  album: "Photo album",
  "pre-retreat": "Pre-retreat form",
  "useful-information": "Useful information",
  settings: "Settings"
};
const mast = document.querySelector(".mast-inner");
if (nav.parentElement !== mast) mast.appendChild(nav);
nav.innerHTML = '<button type="button" id="navigation-menu" aria-expanded="false" aria-controls="navigation-links">Menu</button><div id="navigation-links" hidden></div>';
const menuButton = nav.querySelector("#navigation-menu");
const menuLinks = nav.querySelector("#navigation-links");
function setMenuOpen(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuLinks.hidden = !open;
}
menuButton.addEventListener("click", () => setMenuOpen(menuLinks.hidden));
nav.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !menuLinks.hidden) {
    event.preventDefault();
    setMenuOpen(false);
    menuButton.focus();
  } else if (event.key === "ArrowDown" && event.target === menuButton) {
    event.preventDefault();
    setMenuOpen(true);
    menuLinks.firstElementChild.focus();
  }
});
menuLinks.addEventListener("click", (event) => {
  if (event.target.closest("a") && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
    setMenuOpen(false);
    main.focus({ preventScroll: true });
  }
});
function dismissMenuOutside(event) {
  if (!menuLinks.hidden && !nav.contains(event.target)) setMenuOpen(false);
}
document.addEventListener("click", dismissMenuOutside);
document.addEventListener("focusin", dismissMenuOutside);
const pagesHosted = ((_a = document.querySelector('meta[name="retreat-hosting"]')) == null ? void 0 : _a.content) === "pages" || ((_b = document.querySelector('meta[name="retreat-sample"]')) == null ? void 0 : _b.content) === "local";
const shortHouse = pagesHosted && ((_c = document.querySelector('meta[name="retreat-short-house"]')) == null ? void 0 : _c.content) === "1";
const display = shortHouse || ["display", "display.html"].some((path) => location.pathname === appURL(path).pathname);
const loginGeneration = storagePrefix(appRoot.pathname, (_d = document.querySelector('meta[name="retreat-edition"]')) == null ? void 0 : _d.content) + "generation";
function hasSavedLogin() {
  var _a2;
  try {
    return pagesHosted && !display && ((_a2 = localStorage.getItem(loginGeneration)) == null ? void 0 : _a2.startsWith("saved-"));
  } catch {
    return false;
  }
}
const einkEnabled = () => document.documentElement.hasAttribute("data-eink");
function einkControl() {
  return `<label class="eink-control"><input type="checkbox" data-eink-toggle ${einkEnabled() ? "checked" : ""}><span>E-ink mode</span></label>`;
}
if (display) document.querySelector(".mast-meta").insertAdjacentHTML("beforeend", einkControl());
let displayKey = display && !shortHouse ? location.hash.slice(1) : "";
const displayAccess = () => shortHouse ? {} : { headers: { Authorization: "Bearer " + displayKey } };
function pagesHouseURL() {
  var _a2;
  const value = (_a2 = document.querySelector('meta[name="retreat-house-url"]')) == null ? void 0 : _a2.content;
  if (!pagesHosted || !(value == null ? void 0 : value.startsWith("/"))) return null;
  try {
    const url = new URL(value, appRoot);
    return url.origin === location.origin && !url.hash && !url.search ? url.href : null;
  } catch {
    return null;
  }
}
let sample = null;
const menuSection = (route) => route === "recipes" ? "useful-information" : route;
const selectView = () => {
  const route = location.hash.slice(1);
  if (route === "calendar/gaps") return "calendar";
  return Object.hasOwn(views, menuSection(route)) ? route : "house";
};
let user = null, state = null, entries = [], practiceLoaded = false, view = display ? "display" : selectView(), epoch = 0, requestNumber = 0, lastSync = 0, toastTimer;
let loadingAuth = true, retrySavedLogin = false, offline = false, rendered = "";
const bus = "BroadcastChannel" in window ? new BroadcastChannel("fire-kasina-identity:" + appRoot.pathname) : null;
const esc = (v) => String(v != null ? v : "").replace(
  /[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
);
export function toast(message) {
  const el = document.querySelector("#toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.hidden = true, 4e3);
}
function clock() {
  var _a2;
  const value = ((_a2 = sample == null ? void 0 : sample.now) == null ? void 0 : _a2.slice(11, 16)) || new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(/* @__PURE__ */ new Date());
  setText(document.querySelector("#clock"), "Auckland \xB7 " + value);
}
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
clock();
setInterval(clock, 15e3);
window.addEventListener("retreat-appearance-change", () => {
  if (!einkEnabled() && state && !dialog.open && ["display", "house", "walks"].includes(view)) render(true);
});
function showSample(metadata) {
  sample = metadata || null;
  const info = document.querySelector("#sample-info");
  if (info.hidden !== !sample) info.hidden = !sample;
  if (sample) {
    const date = /* @__PURE__ */ new Date(sample.now.slice(0, 10) + "T12:00:00Z");
    const day = new Intl.DateTimeFormat("en-NZ", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(date);
    if (sample.sharedLive) {
      setText(info, [sample.label, "Test date " + day, "House updates shared live"].join(" \xB7 "));
    } else {
      const sharedDemo = location.origin === "https://niffe.org" && document.querySelector('meta[name="retreat-presence-relay"]');
      setText(info, [sample.label, day, ...sample.localOnly ? [sharedDemo ? "Roster and album shared \xB7 Journal on this device" : "Changes stay in this browser."] : []].join(" \xB7 "));
    }
  } else setText(info, "");
  clock();
}
function connection(message = "") {
  if (notice.hidden !== !message) notice.hidden = !message;
  setText(notice, message);
}
function stale() {
  offline = true;
  pauseArrival();
  updateOutingNote(dialog.firstElementChild, null);
  connection(
    lastSync ? "Offline \xB7 Showing the last update at " + new Intl.DateTimeFormat("en-NZ", {
      timeZone: "Pacific/Auckland",
      hour: "2-digit",
      minute: "2-digit"
    }).format(lastSync) + " Auckland time." : "Connection unavailable. Reconnect to load the retreat."
  );
}
async function api(path, options = {}) {
  const stamp = epoch;
  if (pagesHosted) {
    let timer;
    try {
      const bundle = shortHouse && location.origin === "https://niffe.org" ? import("./house-api.js?v=5b0cbcc839cc") : import("./sample-api.js?v=5b0cbcc839cc");
      const { sampleApi } = await Promise.race([bundle, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("The retreat app could not load. Reconnect and reload this page.")), 2e4);
      })]);
      clearTimeout(timer);
      if (stamp !== epoch) throw new Error("The signed-in account changed. Reopen this page.");
      return await sampleApi(path, options);
    } catch (error) {
      if (error.status === 401 && stamp === epoch) await handleUnauthorized(path);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  let response;
  try {
    response = await fetch(appURL(path), {
      method: options.method || "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(path === "/api/practice/save" || path.startsWith("/api/album") || path === "/api/practice/export" ? 9e4 : 15e3),
      headers: {
        ...options.body !== void 0 ? { "Content-Type": "application/json" } : {},
        ...user && options.method === "POST" ? { "X-Retreat-Account": encodeURIComponent(user) } : {},
        ...options.headers
      },
      ...options.body !== void 0 ? { body: JSON.stringify(options.body) } : {}
    });
  } catch {
    stale();
    throw new Error("Connection unavailable. Reconnect and check the latest entries before retrying.");
  }
  if (!response.ok) {
    if (response.status === 401 && stamp === epoch) await handleUnauthorized(path);
    const data = await response.json().catch(() => ({}));
    throw Object.assign(new Error(data.error || "Could not load the retreat."), { status: response.status });
  }
  return response.json();
}
async function handleUnauthorized(path) {
  if (!user || ["/api/login", "/api/session"].includes(path)) return;
  if (path === "/api/account/password" || path === "/api/admin/password-reset") {
    const owner = user;
    const session = await api("/api/session").catch(() => null);
    if (owner !== user || !session || session.user === user) return;
  }
  clearIdentity();
}
function clearIdentity() {
  watchBoard(false);
  epoch++;
  clearArrival();
  clearBackupSession();
  requestNumber++;
  user = null;
  state = null;
  entries = [];
  practiceLoaded = false;
  lastSync = 0;
  rendered = "";
  resetPracticeView();
  retrySavedLogin = false;
  closeDialog();
  connection();
  loadingAuth = false;
  render();
  clearPushBinding().catch(() => {
  });
}
function closeDialog() {
  if (dialog.open) dialog.close();
  dialog.replaceChildren(document.createElement("form"));
}
function openDialog(title, html, onSubmit) {
  closeDialog();
  const form = dialog.firstElementChild;
  form.innerHTML = `<div class="dialog-title"><h2 id="dialog-heading">${esc(title)}</h2><button type="button" class="icon-btn" aria-label="Close">${icon("close")}</button></div>${html}<p class="form-error" role="alert" hidden></p>`;
  dialog.setAttribute("aria-labelledby", "dialog-heading");
  form.querySelector(".dialog-title button").onclick = closeDialog;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (form.dataset.saving === "yes") return;
    const errorEl = form.querySelector(".form-error");
    errorEl.hidden = true;
    const btn = event.submitter;
    form.dataset.saving = "yes";
    if (btn) btn.disabled = true;
    try {
      await onSubmit(form, btn);
      if (dialog.firstElementChild === form) closeDialog();
    } catch (e) {
      errorEl.textContent = e.message;
      errorEl.hidden = false;
    } finally {
      delete form.dataset.saving;
      if (btn) btn.disabled = false;
    }
  };
  dialog.showModal();
  return form;
}
function navigate(newView) {
  if (!Object.hasOwn(views, menuSection(newView))) return;
  if (location.hash === "#" + newView) {
    view = newView;
    render(true);
    return;
  }
  location.hash = newView;
}
async function mutate(action, data) {
  if (display) {
    if (action !== "presence.set") throw new Error("The house display can only update presence.");
    await api("/api/display/presence", { method: "POST", body: data, ...displayAccess() });
  } else await api("/api/shared", { method: "POST", body: { action, data } });
  await refresh(true);
}
function ctx() {
  var _a2;
  const stamp = epoch, owner = user;
  return {
    user,
    rosterStatusURL: ((_a2 = state == null ? void 0 : state.settings) == null ? void 0 : _a2.rosterStatusURL) || null,
    isCurrent: () => user === owner && epoch === stamp,
    state,
    entries,
    api,
    readFoodReport: async () => {
      const result = display ? await api("/api/display/pre-retreat", displayAccess()) : await api("/api/pre-retreat");
      if (stamp !== epoch || owner !== user || !display && result.user !== owner || !Array.isArray(result.responses))
        throw new Error("Reopen the food summary to try again.");
      return result;
    },
    mutate,
    refresh,
    navigate,
    openDialog,
    closeDialog,
    escape: esc,
    toast,
    onSettingsExtras
  };
}
function onSettingsExtras(container) {
  var _a2, _b2;
  container.insertAdjacentHTML("beforeend", `<section class="panel device-appearance"><h2>Display on this device</h2>${einkControl()}<p>Use a white background and high-contrast text on this browser.</p></section>`);
  const options = document.createElement("div");
  container.append(options);
  renderNotifications(options, ctx());
  renderArrivalSettings(container, ctx());
  const account = document.createElement("section");
  account.className = "panel settings-access";
  const houseURL = pagesHouseURL();
  const displayControls = houseURL ? `<a class="btn" href="${esc(houseURL)}" target="_blank" rel="noreferrer">Open display</a><button type="button" class="btn" data-copy-display>Copy display link</button>` : ((_a2 = state.sample) == null ? void 0 : _a2.localOnly) ? '<button class="btn" data-display>Show test display link</button>' : '<button class="btn" data-make>Create or replace link</button><button class="btn" data-revoke>Revoke link</button>';
  account.innerHTML = `${user === "Niffe" ? '<h2>House display link</h2><p>Anyone with the link can view the display and update house presence.</p><div class="actions">' + displayControls + "</div>" : ""}<h2>Account</h2><div class="account-row"><span>${esc(user)}</span><div class="actions"><button class="btn" data-change-password>Change password</button><button class="btn" data-logout>Sign out</button></div></div>`;
  container.append(account);
  attachAccountSettings(account, ctx(), () => bus == null ? void 0 : bus.postMessage("identity"));
  account.querySelector("[data-logout]").onclick = () => openDialog(
    "Sign out?",
    `<p>Sign out of this device as ${esc(user)}.</p><button class="btn primary">Sign out</button>`,
    async () => {
      const stamp = epoch;
      await api("/api/logout", { method: "POST", body: {} });
      if (stamp !== epoch) return;
      bus == null ? void 0 : bus.postMessage("identity");
      clearIdentity();
    }
  );
  const showLink = (url) => {
    const f = openDialog(
      "House display link",
      `<p>Anyone with this link can open the display. Save a copy now.</p><label class="field">Display link<input readonly value="${esc(url)}"></label><div class="actions"><button class="btn primary">Copy link</button><a class="btn" href="${esc(url)}" target="_blank" rel="noreferrer">Open display</a></div>`,
      async (form) => {
        try {
          await navigator.clipboard.writeText(url);
          toast("Link copied");
        } catch {
          form.querySelector("input").select();
          throw new Error("Link selected. Use your device\u2019s Copy command.");
        }
      }
    );
    f.querySelector("input").select();
  };
  const readLink = async (action) => {
    const { key } = await api("/api/display-link", { method: "POST", body: { action } });
    if (key) showLink(appURL("display.html#" + key).href);
    else toast("House display link revoked");
  };
  const linkAction = (action) => {
    openDialog(
      action === "create" ? "Create house display link?" : "Revoke house display link?",
      `<p>Existing display links will stop working.</p><button class="btn primary">${action === "create" ? "Create link" : "Revoke link"}</button>`,
      () => readLink(action)
    );
  };
  if (user === "Niffe") {
    if (houseURL) account.querySelector("[data-copy-display]").onclick = async () => {
      try {
        await navigator.clipboard.writeText(houseURL);
        toast("Display link copied");
      } catch {
        showLink(houseURL);
      }
    };
    else if ((_b2 = state.sample) == null ? void 0 : _b2.localOnly)
      account.querySelector("[data-display]").onclick = () => readLink("read-sample").catch((error) => toast(error.message));
    else {
      account.querySelector("[data-make]").onclick = () => linkAction("create");
      account.querySelector("[data-revoke]").onclick = () => linkAction("revoke");
    }
  }
}
function signIn(mode = "login", firstName = "", rememberDevice = true) {
  const claiming = mode === "claim";
  const recovering = mode === "recover";
  const newPassword = claiming || recovering;
  const heading = claiming ? "Claim account" : recovering ? "Reset password" : "Sign in";
  const submitLabel = recovering ? "Save password and sign in" : heading;
  main.className = "entry-frame";
  const initial = main.hasAttribute("data-entry-shell");
  if (!initial) main.innerHTML = entryHTML;
  const form = main.querySelector("#signin");
  if (!form) {
    main.innerHTML = '<p>The sign-in page has been updated. <a href="">Reload this page</a></p>';
    return;
  }
  const pending = main.dataset.pendingAccess;
  main.removeAttribute("data-entry-shell");
  delete main.dataset.pendingAccess;
  main.querySelector("[data-boot-message]").hidden = true;
  main.querySelector("[data-eink-toggle]").checked = einkEnabled();
  for (const node of main.querySelectorAll("[data-icon]")) node.innerHTML = icon(node.dataset.icon);
  for (const input of form.querySelectorAll("[data-field]")) input.name = input.dataset.field;
  if (!initial) form.elements.name.value = firstName;
  const remember = form.querySelector("[data-remember]");
  if (remember && pagesHosted) {
    remember.closest("label").hidden = false;
    remember.checked = rememberDevice;
  }
  main.querySelector("#access-heading").textContent = heading;
  main.querySelector("[data-recovery-help]").hidden = !recovering;
  main.querySelector("[data-access-prompt]").textContent = recovering ? "" : claiming ? "Already have a password?" : "First visit?";
  const switchMode = main.querySelector("[data-access-mode]");
  switchMode.textContent = newPassword ? "Sign in instead" : "Claim your account";
  switchMode.dataset.accessMode = newPassword ? "login" : "claim";
  main.querySelector(".access-recovery").hidden = newPassword;
  form.querySelector("[data-name-label]").textContent = newPassword ? "First name" : "Name";
  form.querySelector("[data-recovery-code]").hidden = !recovering;
  form.elements.code.disabled = !recovering;
  form.elements.code.required = recovering;
  form.querySelector("[data-confirm-password]").hidden = !newPassword;
  form.elements.confirmPassword.disabled = !newPassword;
  form.elements.confirmPassword.required = newPassword;
  form.querySelector('label[for="access-password"]').textContent = recovering ? "New password" : "Password";
  form.elements.password.autocomplete = newPassword ? "new-password" : "current-password";
  form.elements.password.placeholder = newPassword ? "Choose a password" : "Your password";
  form.querySelector("#password-hint").hidden = !newPassword;
  if (newPassword) {
    form.elements.password.minLength = 8;
    form.elements.password.setAttribute("aria-describedby", "password-hint");
  }
  const submitButton = form.querySelector(".sign-submit");
  submitButton.type = "submit";
  submitButton.textContent = submitLabel;
  const toggles = main.querySelectorAll("[data-access-mode]");
  const error = form.querySelector(".form-error");
  for (const toggle of toggles) toggle.onclick = () => {
    signIn(toggle.dataset.accessMode, form.elements.name.value, remember == null ? void 0 : remember.checked);
    main.querySelector("#access-heading").focus();
  };
  form.querySelector("#reveal").onclick = (event) => {
    const input = form.elements.password;
    input.type = input.type === "password" ? "text" : "password";
    event.currentTarget.setAttribute(
      "aria-label",
      input.type === "password" ? "Show password" : "Hide password"
    );
    event.currentTarget.setAttribute("aria-pressed", String(input.type === "text"));
  };
  function showError(message, field) {
    error.textContent = message;
    error.hidden = false;
    if (!field) return;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", field.name === "password" && newPassword ? "password-hint access-error" : "access-error");
    field.focus();
  }
  function clearError() {
    error.hidden = true;
    for (const field of form.querySelectorAll("[aria-invalid]")) {
      field.removeAttribute("aria-invalid");
      if (field.name === "password" && newPassword) field.setAttribute("aria-describedby", "password-hint");
      else field.removeAttribute("aria-describedby");
    }
  }
  form.addEventListener("input", clearError);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector(".sign-submit");
    if (submit.disabled) return;
    clearError();
    const fields = form.elements;
    const name = fields.name.value.trim();
    const password = fields.password.value;
    if (!name) return showError("Enter your first name.", fields.name);
    if (recovering && !fields.code.value.trim()) return showError("Enter the reset code Niffe gave you.", fields.code);
    if (!password) return showError("Enter your password.", fields.password);
    if (newPassword && (password.length < 8 || password.length > 512))
      return showError("Use a password between 8 and 512 characters.", fields.password);
    if (newPassword && fields.confirmPassword.value !== password)
      return showError("Enter the same password in both fields.", fields.confirmPassword);
    ++epoch;
    retrySavedLogin = false;
    loadingAuth = false;
    submit.disabled = true;
    if (remember) remember.disabled = true;
    for (const toggle of toggles) toggle.disabled = true;
    form.setAttribute("aria-busy", "true");
    submit.textContent = claiming ? "Claiming account\u2026" : recovering ? "Saving password\u2026" : "Signing in\u2026";
    try {
      const result = await api(claiming ? "/api/claim" : recovering ? "/api/account/recover" : "/api/login", {
        method: "POST",
        body: {
          name,
          password,
          ...pagesHosted ? { remember: (remember == null ? void 0 : remember.checked) === true } : {},
          ...newPassword ? { confirmPassword: fields.confirmPassword.value } : {},
          ...recovering ? { code: fields.code.value.trim() } : {}
        }
      });
      if (!form.isConnected) return;
      epoch++;
      user = result.user;
      if (result.storageUnavailable) toast("This browser could only keep you signed in for this tab.");
      bus == null ? void 0 : bus.postMessage("identity");
      await refresh(true);
      syncPushBinding(ctx()).catch(() => {
      });
    } catch (e) {
      if (form.isConnected) showError(e.message);
      if (user && !state) render(true);
    } finally {
      submit.disabled = false;
      if (remember) remember.disabled = false;
      for (const toggle of toggles) toggle.disabled = false;
      form.removeAttribute("aria-busy");
      submit.textContent = submitLabel;
    }
  };
  if (pending === "submit") setTimeout(() => {
    if (form.isConnected) submitButton.click();
  }, 0);
  else if (pending === "claim" || pending === "recover") main.querySelector('[data-access-mode="' + pending + '"]').click();
}
function renderNavigation() {
  const navKey = (user || "") + "|" + view;
  if (nav.dataset.key === navKey) return;
  nav.dataset.key = navKey;
  nav.hidden = !user || display;
  if (!display) mast.querySelector(".wordmark").href = user ? "#house" : "./";
  mast.classList.toggle("member-header", !nav.hidden);
  setMenuOpen(false);
  menuLinks.innerHTML = nav.hidden ? "" : Object.entries(views).map(
    ([id, label]) => `<a href="#${id}"${view === id ? ' aria-current="page"' : menuSection(view) === id ? ' aria-current="location"' : ""}>${icon(id)}${label}</a>`
  ).join("");
  identity.innerHTML = nav.hidden ? "" : `<span class="person-chip">${icon("user")} ${esc(user)}</span>`;
}
function render(force = false) {
  renderNavigation();
  if (!user && !display) {
    if (rendered !== "signin" || force) signIn();
    rendered = "signin";
    return;
  }
  main.className = "app-page";
  if (menuSection(view) === "useful-information") {
    if (rendered !== view) {
      if (view === "recipes") renderRecipes(main, ctx());
      else renderUsefulInformation(main, ctx());
    }
    rendered = view;
    return;
  }
  if (!state) {
    main.innerHTML = '<p class="loading">Loading retreat\u2026</p>';
    rendered = "";
    return;
  }
  if (view === "practice" && !practiceLoaded) {
    main.innerHTML = offline ? '<p class="loading">Reconnect to load your practice log.</p>' : '<p class="loading">Loading practice log\u2026</p>';
    rendered = "";
    return;
  }
  if (view === "album") renderAlbum(main, ctx());
  else if (view === "pre-retreat") renderPreRetreat(main, ctx());
  else if (view === "practice") renderPractice(main, ctx());
  else renderShared(main, view, ctx());
  rendered = view;
}
async function refresh(force = false) {
  var _a2, _b2, _c2, _d2, _e2;
  if (!display && !user) return;
  if (user && nav.hidden) renderNavigation();
  const stamp = epoch, seq = ++requestNumber, current = view;
  if (menuSection(current) === "useful-information") {
    if (rendered !== current) render();
    else if (current === "recipes") (_a2 = main.querySelector("[data-recipes]")) == null ? void 0 : _a2.refreshRecipes();
  }
  try {
    let changed = false;
    const result = display ? await api("/api/display", displayAccess()) : await api("/api/state");
    if (stamp !== epoch || seq !== requestNumber || current !== view) return;
    if (!display && result.user !== user) {
      clearIdentity();
      await restore();
      return;
    }
    let privateRows = entries;
    if (!display && current === "practice") {
      const privateResult = await api("/api/practice");
      if (stamp !== epoch || seq !== requestNumber || current !== view) return;
      if (privateResult.user !== user) {
        clearIdentity();
        await restore();
        return;
      }
      privateRows = privateResult.entries;
    }
    const next = display ? result : result.state;
    if (dialog.open) {
      updateOutingNote(dialog.firstElementChild, next);
      (_c2 = (_b2 = dialog.firstElementChild) == null ? void 0 : _b2.updateComments) == null ? void 0 : _c2.call(_b2, next);
    }
    showSample(next.sample);
    const signature = (s) => {
      var _a3;
      if (!s) return "";
      if (!einkEnabled()) return JSON.stringify({ ...s, now: (_a3 = s.now) == null ? void 0 : _a3.slice(0, 16) });
      return JSON.stringify({
        ...s,
        now: current === "house" ? currentHouseItems(s) : null,
        ...s.sample ? { sample: { ...s.sample, now: s.sample.now.slice(0, 10) } } : {}
      });
    };
    changed = signature(next) !== signature(state) || JSON.stringify(privateRows) !== JSON.stringify(entries);
    if (!force && dialog.open && !display) return;
    if (einkEnabled() && state && !changed && !force) {
      state.now = next.now;
      if (next.sample) state.sample = next.sample;
    } else state = next;
    entries = privateRows;
    if (!display && current === "practice") practiceLoaded = true;
    offline = false;
    lastSync = Date.now();
    connection();
    if (force || changed || rendered !== view) render();
    else if (view === "album") (_d2 = main.querySelector("[data-album]")) == null ? void 0 : _d2.refreshAlbum();
    else if (view === "pre-retreat") (_e2 = main.querySelector("[data-pre-retreat]")) == null ? void 0 : _e2.refreshFood();
    if (!display && user) {
      if (state.presenceUnavailable) pauseArrival();
      else syncArrival(ctx());
      Promise.resolve(checkDailyBackup(ctx())).catch(() => {
      });
    }
    connectBoard();
  } catch (e) {
    if (stamp !== epoch || seq !== requestNumber) return;
    if (dialog.open) updateOutingNote(dialog.firstElementChild, null);
    if (display && [401, 403].includes(e.status)) {
      state = null;
      closeDialog();
      main.className = "app-page";
      main.innerHTML = "<h1>House display</h1><p>This link is inactive. Ask Niffe for a current link.</p>";
      connection();
      return;
    }
    if (!e.status || e.status >= 500) stale();
    if (force && !state && menuSection(current) !== "useful-information") {
      main.className = "app-page";
      main.innerHTML = '<h1>Retreat unavailable</h1><button class="btn" id="retry">Try again</button>';
      main.querySelector("#retry").onclick = () => refresh(true);
    }
    if (force && state) {
      if (current === "practice" && !practiceLoaded) render();
      throw e;
    }
  }
}
async function restore() {
  if (display) {
    loadingAuth = false;
    await refresh(true);
    return;
  }
  const stamp = epoch;
  loadingAuth = true;
  retrySavedLogin = false;
  try {
    const result = await api("/api/session");
    if (stamp !== epoch) return;
    showSample(result.sample);
    loadingAuth = false;
    user = result.user;
    connection();
    offline = false;
    if (user) {
      await refresh(true);
      syncPushBinding(ctx()).catch(() => {
      });
    } else {
      render();
      clearPushBinding().catch(() => {
      });
    }
  } catch {
    if (stamp === epoch) {
      loadingAuth = false;
      stale();
      retrySavedLogin = !user && hasSavedLogin();
      if (retrySavedLogin) connection("Reconnecting to confirm your saved sign-in\u2026");
      render();
    }
  }
}
bus == null ? void 0 : bus.addEventListener("message", () => {
  if (!display) {
    clearIdentity();
    restore();
  }
});
function focusMain() {
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: "start" });
}
(_e = document.querySelector(".skip")) == null ? void 0 : _e.addEventListener("click", (event) => {
  event.preventDefault();
  focusMain();
});
function cleanHouseHash() {
  if (!location.hash) return;
  const focus = location.hash === "#main";
  history.replaceState(history.state, "", location.pathname + location.search);
  if (focus) focusMain();
}
if (shortHouse) cleanHouseHash();
window.addEventListener("hashchange", () => {
  if (display) {
    if (shortHouse) {
      cleanHouseHash();
      return;
    }
    if (location.hash === "#main" && displayKey) {
      history.replaceState(history.state, "", location.pathname + location.search + "#" + displayKey);
      focusMain();
      return;
    }
    displayKey = location.hash.slice(1);
    epoch++;
    state = null;
    lastSync = 0;
    closeDialog();
    render(true);
    refresh(true).catch((error) => toast(error.message));
    return;
  }
  view = selectView();
  if (user) {
    setMenuOpen(false);
    closeDialog();
    render(true);
    refresh(true).catch((e) => toast(e.message));
  }
});
window.addEventListener("online", () => {
  (user || display ? refresh(true) : restore()).catch((e) => toast(e.message));
});
window.addEventListener("offline", stale);
window.addEventListener("storage", (event) => {
  var _a2;
  if (pagesHosted && !display && (event.key === loginGeneration || event.key === null)) {
    if (!event.newValue || !bus) clearIdentity();
    if (event.newValue && !bus) restore();
  }
  if (pagesHosted && ((_a2 = event.key) == null ? void 0 : _a2.includes(":presence:"))) poll();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted && !display) {
    clearIdentity();
    restore();
  }
});
let polling = false, pollAgain = false;
let dialogUpdatePending = false;
dialog.addEventListener("close", () => {
  if (dialogUpdatePending && !dialog.open) {
    dialogUpdatePending = false;
    poll();
  }
});
async function poll() {
  var _a2, _b2;
  if (document.hidden || loadingAuth) return;
  if (!user && !display) {
    if (retrySavedLogin && navigator.onLine) await restore();
    return;
  }
  if (!display && dialog.open && !((_a2 = dialog.firstElementChild) == null ? void 0 : _a2.dataset.outingViewer)) {
    dialogUpdatePending = true;
    if (!((_b2 = dialog.firstElementChild) == null ? void 0 : _b2.updateComments)) return;
  }
  if (polling) {
    pollAgain = true;
    return;
  }
  polling = true;
  try {
    do {
      pollAgain = false;
      await refresh();
    } while (pollAgain && !document.hidden);
  } catch {
  } finally {
    polling = false;
  }
}
const hostedFeeds = pagesHosted && location.origin === "https://niffe.org";
const feeds = hostedFeeds ? [
  { url: "https://fire-kasina-retreat-test-roster.niffe.chatgpt.site/house/changes" },
  { url: "https://fire-kasina-test-photo-album.niffe.chatgpt.site/house/changes" }
] : pagesHosted ? [] : [{
  url: appURL(display ? "api/display/changes" : "api/changes"),
  get headers() {
    return display ? displayAccess().headers : void 0;
  }
}];
const watchBoard = boardUpdates(feeds, poll);
function connectBoard() {
  watchBoard(!document.hidden && navigator.onLine && !loadingAuth && Boolean(user || display));
}
document.addEventListener("visibilitychange", () => {
  connectBoard();
  poll();
});
window.addEventListener("offline", connectBoard);
window.addEventListener("online", connectBoard);
window.addEventListener("pagehide", () => watchBoard(false));
window.addEventListener("pageshow", connectBoard);
setInterval(poll, 12e3);
if (!shortHouse && "serviceWorker" in navigator)
  navigator.serviceWorker.register(appURL("sw.js"), { scope: appRoot.href }).catch(() => {
  });
if (hasSavedLogin() && !main.dataset.pendingAccess && !main.querySelector("#signin input:focus")) {
  main.removeAttribute("data-entry-shell");
  main.className = "app-page";
  main.innerHTML = '<p class="loading" role="status">Signing you back in\u2026</p>';
} else if (!display) render();
restore();
