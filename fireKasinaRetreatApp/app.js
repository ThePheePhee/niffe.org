import { icon } from './icons.js?v=6a7d981c54ab';
import { boardUpdates } from './board-updates.js?v=6a7d981c54ab';
import { appRoot, appURL } from './app-path.js?v=6a7d981c54ab';
import { renderShared, currentHouseItems } from './shared.js?v=6a7d981c54ab';
import { updateOutingNote } from './outing-note.js?v=6a7d981c54ab';
import { renderAlbum } from './album.js?v=6a7d981c54ab';
import { attachAccountSettings } from './account-settings.js?v=6a7d981c54ab';
import { renderPractice, resetPracticeView } from './practice.js?v=6a7d981c54ab';
import { renderArrivalSettings, syncArrival, clearArrival } from './arrival.js?v=6a7d981c54ab';
import { checkDailyBackup, clearBackupSession } from './practice-backup.js?v=6a7d981c54ab';
import { renderNotifications, syncPushBinding, clearPushBinding } from './notifications.js?v=6a7d981c54ab';

const main = document.querySelector('#main'),
  nav = document.querySelector('#navigation'),
  dialog = document.querySelector('#dialog');
const notice = document.querySelector('#connection'),
  identity = document.querySelector('#identity');
const views = {
  house: 'House',
  calendar: 'Calendar',
  shopping: 'Shopping',
  walks: 'Raboon’s walks',
  practice: 'Practice log',
  album: 'Photo album',
  settings: 'Settings',
};
const browserSample = document.querySelector('meta[name="retreat-sample"]')?.content === 'local';
const shortHouse = browserSample && document.querySelector('meta[name="retreat-short-house"]')?.content === '1';
const display = shortHouse || ['display', 'display.html'].some((path) => location.pathname === appURL(path).pathname);
const einkEnabled = () => document.documentElement.hasAttribute('data-eink');
function einkControl() {
  return `<label class="eink-control"><input type="checkbox" data-eink-toggle ${einkEnabled() ? 'checked' : ''}><span>E-ink mode</span></label>`;
}
if (display) document.querySelector('.mast-meta').insertAdjacentHTML('beforeend', einkControl());
let displayKey = display && !shortHouse ? location.hash.slice(1) : '';
const displayAccess = () => shortHouse ? {} : { headers: { Authorization:'Bearer ' + displayKey } };
function sampleHouseURL() {
  const value = document.querySelector('meta[name="retreat-house-url"]')?.content;
  if (!browserSample || !value?.startsWith('/')) return null;
  try {
    const url = new URL(value, appRoot);
    return url.origin === location.origin && !url.hash && !url.search ? url.href : null;
  } catch { return null; }
}
let sample = null;
const selectView = () => {
  const route = location.hash.slice(1);
  if (route === 'calendar/gaps') return 'calendar';
  return Object.hasOwn(views, route) ? route : 'house';
};
let user = null,
  state = null,
  entries = [],
  practiceLoaded = false,
  view = display ? 'display' : selectView(),
  epoch = 0,
  requestNumber = 0,
  lastSync = 0,
  toastTimer;
let loadingAuth = true,
  offline = false,
  rendered = '';
const bus = 'BroadcastChannel' in window ? new BroadcastChannel('fire-kasina-identity:' + appRoot.pathname) : null;
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export function toast(message) {
  const el = document.querySelector('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 4000);
}
function clock() {
  const value = sample?.now?.slice(11,16) || new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  setText(document.querySelector('#clock'), 'Auckland · ' + value);
}
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
clock();
setInterval(clock, 15000);
window.addEventListener('retreat-appearance-change', () => {
  if (!einkEnabled() && state && !dialog.open && ['display','house','walks'].includes(view)) render(true);
});
function showSample(metadata) {
  sample = metadata || null;
  const info = document.querySelector('#sample-info');
  if (info.hidden !== !sample) info.hidden = !sample;
  if (sample) {
    const date = new Date(sample.now.slice(0,10) + 'T12:00:00Z');
    const day = new Intl.DateTimeFormat('en-NZ', {timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(date);
    if (sample.sharedLive) {
      setText(info, [sample.label, 'Test date ' + day, 'House updates shared live'].join(' · '));
    } else {
      const sharedDemo = location.origin === 'https://niffe.org' && document.querySelector('meta[name="retreat-presence-relay"]');
      setText(info, [sample.label, day, ...(sample.localOnly ? [sharedDemo ? 'Roster and album shared · Journal on this device' : 'Changes stay in this browser.'] : [])].join(' · '));
    }
  } else setText(info, '');
  clock();
}
function connection(message = '') {
  if (notice.hidden !== !message) notice.hidden = !message;
  setText(notice, message);
}
function stale() {
  offline = true;
  updateOutingNote(dialog.firstElementChild, null);
  connection(
    lastSync
      ? 'Offline · Showing the last update at ' +
          new Intl.DateTimeFormat('en-NZ', {
            timeZone: 'Pacific/Auckland',
            hour: '2-digit',
            minute: '2-digit',
          }).format(lastSync) +
          ' Auckland time.'
      : 'Connection unavailable. Reconnect to load the retreat.',
  );
}
async function api(path, options = {}) {
  if (browserSample) {
    const { sampleApi } = await import('./sample-api.js?v=6a7d981c54ab');
    try {
      return await sampleApi(path, options);
    } catch (error) {
      if (error.status === 401) await handleUnauthorized(path);
      throw error;
    }
  }
  let response;
  try {
    response = await fetch(appURL(path), {
      method: options.method || 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(path === '/api/practice/save' || path.startsWith('/api/album') || path === '/api/practice/export' ? 90000 : 15000),
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(user && options.method === 'POST' ? { 'X-Retreat-Account': encodeURIComponent(user) } : {}),
        ...options.headers,
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    stale();
    throw new Error('Connection unavailable. Reconnect and check the latest entries before retrying.');
  }
  if (!response.ok) {
    if (response.status === 401) await handleUnauthorized(path);
    const data = await response.json().catch(() => ({}));
    throw Object.assign(new Error(data.error || 'Could not load the retreat.'), { status: response.status });
  }
  return response.json();
}
async function handleUnauthorized(path) {
  if (!user || ['/api/login', '/api/session'].includes(path)) return;
  if (path === '/api/account/password' || path === '/api/admin/password-reset') {
    const owner = user;
    const session = await api('/api/session').catch(() => null);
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
  rendered = '';
  resetPracticeView();
  closeDialog();
  connection();
  loadingAuth = false;
  render();
  clearPushBinding().catch(() => {});
}
function closeDialog() {
  if (dialog.open) dialog.close();
  dialog.replaceChildren(document.createElement('form'));
}
function openDialog(title, html, onSubmit) {
  closeDialog();
  const form = dialog.firstElementChild;
  form.innerHTML = `<div class="dialog-title"><h2 id="dialog-heading">${esc(title)}</h2><button type="button" class="icon-btn" aria-label="Close">${icon('close')}</button></div>${html}<p class="form-error" role="alert" hidden></p>`;
  dialog.setAttribute('aria-labelledby', 'dialog-heading');
  form.querySelector('.dialog-title button').onclick = closeDialog;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (form.dataset.saving === 'yes') return;
    const errorEl = form.querySelector('.form-error');
    errorEl.hidden = true;
    const btn = event.submitter;
    form.dataset.saving = 'yes';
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
  if (!Object.hasOwn(views, newView)) return;
  if (location.hash === '#' + newView) {
    view = newView;
    render(true);
    return;
  }
  location.hash = newView;
}
async function mutate(action, data) {
  if (display) {
    if (action !== 'presence.set') throw new Error('The house display can only update presence.');
    await api('/api/display/presence', { method: 'POST', body: data, ...displayAccess() });
  } else await api('/api/shared', { method: 'POST', body: { action, data } });
  await refresh(true);
}
function ctx() {
  const stamp = epoch, owner = user;
  return {
  user,
  isCurrent: () => user === owner && epoch === stamp,
  state,
  entries,
  api,
  mutate,
  refresh,
  navigate,
  openDialog,
  closeDialog,
  escape: esc,
  toast,
  onSettingsExtras,
  };
}
function onSettingsExtras(container) {
  container.insertAdjacentHTML('beforeend', `<section class="panel device-appearance"><h2>Display on this device</h2>${einkControl()}<p>Use a white background and high-contrast text on this browser.</p></section>`);
  const options = document.createElement('div');
  container.append(options);
  renderNotifications(options, ctx());
  renderArrivalSettings(container, ctx());
  const account = document.createElement('section');
  account.className = 'panel settings-access';
  const houseURL = state.sample?.localOnly ? sampleHouseURL() : null;
  const displayControls = houseURL
    ? `<a class="btn" href="${esc(houseURL)}" target="_blank" rel="noreferrer">Open display</a><button type="button" class="btn" data-copy-display>Copy display link</button>`
    : state.sample?.localOnly
    ? '<button class="btn" data-display>Show test display link</button>'
    : '<button class="btn" data-make>Create or replace link</button><button class="btn" data-revoke>Revoke link</button>';
  account.innerHTML = `${user === 'Niffe' ? '<h2>House display link</h2><p>Anyone with the link can view the display and update house presence.</p><div class="actions">'+displayControls+'</div>' : ''}<h2>Account</h2><div class="account-row"><span>${esc(user)}</span><div class="actions"><button class="btn" data-change-password>Change password</button><button class="btn" data-logout>Sign out</button></div></div>`;
  container.append(account);
  attachAccountSettings(account, ctx(), () => bus?.postMessage('identity'));
  account.querySelector('[data-logout]').onclick = () =>
    openDialog(
      'Sign out?',
      `<p>Sign out of this device as ${esc(user)}.</p><button class="btn primary">Sign out</button>`,
      async () => {
        await api('/api/logout', { method: 'POST', body: {} });
        bus?.postMessage('identity');
        clearIdentity();
      },
    );
  const showLink = (url) => {
    const f = openDialog(
      'House display link',
      `<p>Anyone with this link can open the display. Save a copy now.</p><label class="field">Display link<input readonly value="${esc(url)}"></label><div class="actions"><button class="btn primary">Copy link</button><a class="btn" href="${esc(url)}" target="_blank" rel="noreferrer">Open display</a></div>`,
      async (form) => {
        try { await navigator.clipboard.writeText(url); toast('Link copied'); }
        catch {
          form.querySelector('input').select();
          throw new Error('Link selected. Use your device’s Copy command.');
        }
      },
    );
    f.querySelector('input').select();
  };
  const readLink = async (action) => {
    const { key } = await api('/api/display-link', { method: 'POST', body: { action } });
    if (key) showLink(appURL('display.html#' + key).href);
    else toast('House display link revoked');
  };
  const linkAction = (action) => {
    openDialog(
      action === 'create' ? 'Create house display link?' : 'Revoke house display link?',
      `<p>Existing display links will stop working.</p><button class="btn primary">${action === 'create' ? 'Create link' : 'Revoke link'}</button>`,
      () => readLink(action),
    );
  };
  if (user === 'Niffe') {
    if (houseURL) account.querySelector('[data-copy-display]').onclick = async () => {
      try { await navigator.clipboard.writeText(houseURL); toast('Display link copied'); }
      catch { showLink(houseURL); }
    };
    else if (state.sample?.localOnly)
      account.querySelector('[data-display]').onclick = () => readLink('read-sample').catch(error => toast(error.message));
    else {
      account.querySelector('[data-make]').onclick = () => linkAction('create');
      account.querySelector('[data-revoke]').onclick = () => linkAction('revoke');
    }
  }
}
function signIn(mode = 'login', firstName = '') {
  const claiming = mode === 'claim';
  const recovering = mode === 'recover';
  const newPassword = claiming || recovering;
  const heading = claiming ? 'Claim account' : recovering ? 'Reset password' : 'Sign in';
  const submitLabel = recovering ? 'Save password and sign in' : heading;
  main.className = 'entry-frame';
  main.innerHTML = `<div class="entry-art"><div class="entry-copy"><p class="eyebrow"><span class="ember-rule"></span>Christmas 2026</p><h1>Fire Kasina<br><em>Retreat</em></h1><p class="place">${icon('pin')} Whangaparāoa, Auckland</p></div></div>
  <section class="entry-form" aria-labelledby="access-heading"><div class="entry-form-inner"><div class="access-mark">${icon('lock')}</div><h2 id="access-heading" tabindex="-1">${heading}</h2>
  ${recovering ? '<p class="access-description">Enter the code Niffe gave you and choose a new password.</p>' : ''}
  <p class="access-switch">${recovering ? '' : claiming ? 'Already have a password?' : 'First visit?'} <button type="button" data-access-mode="${newPassword ? 'login' : 'claim'}">${newPassword ? 'Sign in instead' : 'Claim your account'}</button></p>
  <form id="signin" novalidate>
  <label class="field">${newPassword ? 'First name' : 'Name'}<input name="name" autocomplete="username" autocapitalize="words" spellcheck="false" required maxlength="64" placeholder="Your first name" value="${esc(firstName)}"></label>
  ${recovering ? '<label class="field">Reset code<input name="code" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" required></label>' : ''}
  <div class="field"><label for="access-password">${recovering ? 'New password' : 'Password'}</label><span class="password-wrap"><input id="access-password" name="password" type="password" required autocomplete="${newPassword ? 'new-password' : 'current-password'}" placeholder="${newPassword ? 'Choose a password' : 'Your password'}" ${newPassword ? 'minlength="8" aria-describedby="password-hint"' : ''} maxlength="512"><button type="button" class="icon-btn" id="reveal" aria-label="Show password" aria-pressed="false">${icon('eye')}</button></span>
  ${newPassword ? '<span id="password-hint" class="access-hint">Use 8–512 characters.</span>' : ''}</div>
  ${newPassword ? '<label class="field">Confirm password<input type="password" name="confirmPassword" required autocomplete="new-password" maxlength="512"></label>' : ''}
  <p class="form-error" id="access-error" role="alert" hidden></p><button class="btn primary sign-submit">${submitLabel}</button></form>
  ${mode === 'login' ? '<p class="access-switch access-recovery">Have a code? <button type="button" data-access-mode="recover">Use a reset code</button></p>' : ''}
  <div class="signin-foot">${icon('key')} <span>Need access? Contact Niffe.</span></div></div></section>`;
  const form = main.querySelector('form');
  const toggles = main.querySelectorAll('[data-access-mode]');
  const error = form.querySelector('.form-error');
  for (const toggle of toggles) toggle.onclick = () => {
    signIn(toggle.dataset.accessMode, form.elements.name.value);
    main.querySelector('#access-heading').focus();
  };
  form.querySelector('#reveal').onclick = (event) => {
    const input = form.elements.password;
    input.type = input.type === 'password' ? 'text' : 'password';
    event.currentTarget.setAttribute(
      'aria-label',
      input.type === 'password' ? 'Show password' : 'Hide password',
    );
    event.currentTarget.setAttribute('aria-pressed', String(input.type === 'text'));
  };
  function showError(message, field) {
    error.textContent = message;
    error.hidden = false;
    if (!field) return;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', field.name === 'password' && newPassword ? 'password-hint access-error' : 'access-error');
    field.focus();
  }
  function clearError() {
    error.hidden = true;
    for (const field of form.querySelectorAll('[aria-invalid]')) {
      field.removeAttribute('aria-invalid');
      if (field.name === 'password' && newPassword) field.setAttribute('aria-describedby', 'password-hint');
      else field.removeAttribute('aria-describedby');
    }
  }
  form.addEventListener('input', clearError);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector('.sign-submit');
    if (submit.disabled) return;
    clearError();
    const fields = form.elements;
    const name = fields.name.value.trim();
    const password = fields.password.value;
    if (!name) return showError('Enter your first name.', fields.name);
    if (recovering && !fields.code.value.trim()) return showError('Enter the reset code Niffe gave you.', fields.code);
    if (!password) return showError('Enter your password.', fields.password);
    if (newPassword && (password.length < 8 || password.length > 512))
      return showError('Use a password between 8 and 512 characters.', fields.password);
    if (newPassword && fields.confirmPassword.value !== password)
      return showError('Enter the same password in both fields.', fields.confirmPassword);
    submit.disabled = true;
    for (const toggle of toggles) toggle.disabled = true;
    form.setAttribute('aria-busy', 'true');
    submit.textContent = claiming ? 'Claiming account…' : recovering ? 'Saving password…' : 'Signing in…';
    try {
      const result = await api(claiming ? '/api/claim' : recovering ? '/api/account/recover' : '/api/login', {
        method: 'POST',
        body: { name, password, ...(newPassword ? {confirmPassword:fields.confirmPassword.value} : {}), ...(recovering ? {code:fields.code.value.trim()} : {}) },
      });
      if (!form.isConnected) return;
      epoch++;
      user = result.user;
      bus?.postMessage('identity');
      await refresh(true);
      syncPushBinding(ctx()).catch(() => {});
    } catch (e) {
      if (form.isConnected) showError(e.message);
      if (user && !state) render(true);
    } finally {
      submit.disabled = false;
      for (const toggle of toggles) toggle.disabled = false;
      form.removeAttribute('aria-busy');
      submit.textContent = submitLabel;
    }
  };
}
function render(force = false) {
  const navKey = (user || '') + '|' + view;
  if (nav.dataset.key !== navKey) {
    nav.dataset.key = navKey;
    nav.hidden = !user || display;
    nav.innerHTML =
      user && !display
        ? `<div class="nav-inner">${Object.entries(views)
            .map(
              ([id, label]) =>
                `<a href="#${id}" aria-label="${label}" ${view === id ? 'aria-current="page"' : ''}>${icon(id)}<span class="nav-full">${label}</span><span class="nav-short">${id === 'walks' ? 'Walks' : label}</span></a>`,
            )
            .join('')}</div>`
        : '';
    identity.innerHTML =
      user && !display ? `<span class="person-chip">${icon('user')} ${esc(user)}</span>` : '';
  }
  if (!user && !display) {
    if (rendered !== 'signin' || force) signIn();
    rendered = 'signin';
    return;
  }
  main.className = 'app-page';
  if (!state) {
    main.innerHTML = '<p class="loading">Loading retreat…</p>';
    rendered = '';
    return;
  }
  if (view === 'practice' && !practiceLoaded) {
    main.innerHTML = offline
      ? '<p class="loading">Reconnect to load your practice log.</p>'
      : '<p class="loading">Loading practice log…</p>';
    rendered = '';
    return;
  }
  if (view === 'album') renderAlbum(main,ctx());
  else if (view === 'practice') renderPractice(main, ctx());
  else renderShared(main, view, ctx());
  rendered = view;
}
async function refresh(force = false) {
  if (!display && !user) return;
  const stamp = epoch,
    seq = ++requestNumber,
    current = view;
  try {
    let changed = false;
    const result = display
      ? await api('/api/display', displayAccess())
      : await api('/api/state');
    if (stamp !== epoch || seq !== requestNumber || current !== view) return;
    if (!display && result.user !== user) {
      clearIdentity();
      await restore();
      return;
    }
    let privateRows = entries;
    if (!display && current === 'practice') {
      const privateResult = await api('/api/practice');
      if (stamp !== epoch || seq !== requestNumber || current !== view) return;
      if (privateResult.user !== user) {
        clearIdentity();
        await restore();
        return;
      }
      privateRows = privateResult.entries;
    }
    const next = display ? result : result.state;
    if (dialog.open) updateOutingNote(dialog.firstElementChild, next);
    showSample(next.sample);
    const signature = (s) => {
      if (!s) return '';
      if (!einkEnabled()) return JSON.stringify({ ...s, now: s.now?.slice(0, 16) });
      // The clock has its own text node. Keep active meal/notice transitions; fixed
      // walk timestamps and other screens need no full repaint on each new minute.
      return JSON.stringify({ ...s, now: current === 'house' ? currentHouseItems(s) : null,
        ...(s.sample ? {sample:{...s.sample, now:s.sample.now.slice(0,10)}} : {}) });
    };
    changed = signature(next) !== signature(state) || JSON.stringify(privateRows) !== JSON.stringify(entries);
    if (!force && dialog.open && !display) return;
    if (einkEnabled() && state && !changed && !force) {
      // Existing form handlers use this state object to prefill new entries.
      state.now = next.now;
      if (next.sample) state.sample = next.sample;
    } else state = next;
    entries = privateRows;
    if (!display && current === 'practice') practiceLoaded = true;
    offline = false;
    lastSync = Date.now();
    connection();
    if (force || changed || rendered !== view) render();
    else if (view === 'album') main.querySelector('[data-album]')?.refreshAlbum();
    if (!display && user) {
      syncArrival(ctx());
      Promise.resolve(checkDailyBackup(ctx())).catch(() => {});
    }
    connectBoard();
  } catch (e) {
    if (stamp !== epoch || seq !== requestNumber) return;
    if (dialog.open) updateOutingNote(dialog.firstElementChild, null);
    if (display && [401, 403].includes(e.status)) {
      state = null;
      closeDialog();
      main.className = 'app-page';
      main.innerHTML = '<h1>House display</h1><p>This link is inactive. Ask Niffe for a current link.</p>';
      connection();
      return;
    }
    if (!e.status || e.status >= 500) stale();
    if (force && !state) {
      main.className = 'app-page';
      main.innerHTML = '<h1>Retreat unavailable</h1><button class="btn" id="retry">Try again</button>';
      main.querySelector('#retry').onclick = () => refresh(true);
    }
    if (force && state) {
      if (current === 'practice' && !practiceLoaded) render();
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
  try {
    const result = await api('/api/session');
    if (stamp !== epoch) return;
    showSample(result.sample);
    loadingAuth = false;
    user = result.user;
    connection();
    offline = false;
    if (user) {
      await refresh(true);
      syncPushBinding(ctx()).catch(() => {});
    } else {
      render();
      clearPushBinding().catch(() => {});
    }
  } catch {
    if (stamp === epoch) {
      loadingAuth = false;
      stale();
      render();
    }
  }
}
bus?.addEventListener('message', () => {
  if (!display) {
    clearIdentity();
    restore();
  }
});
function focusMain() {
  main.focus({preventScroll:true});
  main.scrollIntoView({block:'start'});
}
document.querySelector('.skip')?.addEventListener('click', event => {
  event.preventDefault();
  focusMain();
});
function cleanHouseHash() {
  if (!location.hash) return;
  const focus = location.hash === '#main';
  history.replaceState(history.state, '', location.pathname + location.search);
  if (focus) focusMain();
}
if (shortHouse) cleanHouseHash();
window.addEventListener('hashchange', () => {
  if (display) {
    if (shortHouse) { cleanHouseHash(); return; }
    if (location.hash === '#main' && displayKey) {
      history.replaceState(history.state, '', location.pathname + location.search + '#' + displayKey);
      focusMain();
      return;
    }
    displayKey = location.hash.slice(1);
    epoch++;
    state = null;
    lastSync = 0;
    closeDialog();
    render(true);
    refresh(true).catch(error => toast(error.message));
    return;
  }
  view = selectView();
  if (user) {
    closeDialog();
    render(true);
    refresh(true).catch((e) => toast(e.message));
  }
});
window.addEventListener('online', () => {
  (user || display ? refresh(true) : restore()).catch((e) => toast(e.message));
});
window.addEventListener('offline', stale);
window.addEventListener('storage', (event) => {
  if (browserSample && event.key?.includes(':presence:')) poll();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted && !display) {
    clearIdentity();
    restore();
  }
});
let polling = false, pollAgain = false;
let dialogUpdatePending = false;
dialog.addEventListener('close', () => {
  if (dialogUpdatePending && !dialog.open) {
    dialogUpdatePending = false;
    poll();
  }
});
async function poll() {
  if (document.hidden || loadingAuth || !(user || display)) return;
  if (!display && dialog.open && !dialog.firstElementChild?.dataset.outingViewer) {
    dialogUpdatePending = true;
    return;
  }
  if (polling) { pollAgain = true; return; }
  polling = true;
  try {
    do { pollAgain = false; await refresh(); } while (pollAgain && !document.hidden);
  } catch { /* refresh shows the connection state; the next update retries. */ }
  finally { polling = false; }
}
const hostedFeeds = browserSample && location.origin === 'https://niffe.org';
const feeds = hostedFeeds ? [
  {url:'https://fire-kasina-retreat-test-roster.niffe.chatgpt.site/house/changes'},
  {url:'https://fire-kasina-test-photo-album.niffe.chatgpt.site/house/changes'},
] : browserSample ? [] : [{url:appURL(display ? 'api/display/changes' : 'api/changes'),
  get headers() { return display ? displayAccess().headers : undefined; }}];
const watchBoard = boardUpdates(feeds, poll);
function connectBoard() { watchBoard(!document.hidden && navigator.onLine && !loadingAuth && Boolean(user || display)); }
document.addEventListener('visibilitychange', () => { connectBoard(); poll(); });
window.addEventListener('offline', connectBoard);
window.addEventListener('online', connectBoard);
window.addEventListener('pagehide', () => watchBoard(false));
window.addEventListener('pageshow', connectBoard);
setInterval(poll, 12000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register(appURL('sw.js'), {scope: appRoot.href}).catch(() => {});
restore();
