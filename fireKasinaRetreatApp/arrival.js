import { appRoot, appURL } from './app-path.js?v=6a7d981c54ab';

const storageKey = (name) => 'retreat-arrival:' + appRoot.pathname + ':' + name;
const toRad = (degrees) => (degrees * Math.PI) / 180;
export function distanceMetres(a, b) {
  const lat = toRad(b.latitude - a.latitude),
    lon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(lon / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function houseBoundary(coords, house) {
  if (!Number.isFinite(coords.accuracy) || coords.accuracy < 0 || coords.accuracy > house.radius)
    return 'uncertain';
  const distance = distanceMetres(coords, house);
  if (distance + coords.accuracy <= house.radius) return 'inside';
  if (distance - coords.accuracy > house.radius * 1.25) return 'outside';
  return 'uncertain';
}
let watch,
  watching,
  latest,
  errorMessage = '',
  previous;
function preferences(name) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(name))) || {};
  } catch {
    return {};
  }
}
function save(name, prefs) {
  localStorage.setItem(storageKey(name), JSON.stringify(prefs));
}
function stop() {
  if (watch !== undefined) navigator.geolocation.clearWatch(watch);
  watch = watching = undefined;
}
function hide() {
  document.getElementById('arrival-prompt').hidden = true;
}
export function clearArrival() {
  stop();
  hide();
  latest = previous = null;
  errorMessage = '';
}
function show(ctx, fromLink = false) {
  if (!ctx.isCurrent() || document.hidden) return;
  const banner = document.getElementById('arrival-prompt');
  const due = !fromLink;
  banner.querySelector('strong').textContent = due ? 'Back at the house?' : 'Check back in?';
  banner.hidden = false;
  banner.querySelector('[data-arrived]').onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await ctx.mutate('presence.set', { name: ctx.user, status: 'in', note: '' });
      if (ctx.isCurrent()) {
        hide();
        ctx.toast('You’re checked in.');
      }
    } catch (error) {
      if (ctx.isCurrent()) ctx.toast(error.message);
    } finally {
      button.disabled = false;
    }
  };
  banner.querySelector('[data-later]').onclick = () => {
    const prefs = preferences(ctx.user);
    save(ctx.user, { ...prefs, dismissed: true });
    hide();
  };
}
export function syncArrival(ctx) {
  latest = ctx;
  const house = ctx.state.settings?.houseLocation;
  const person = ctx.state.people.find((p) => p.name === ctx.user);
  const pref = preferences(ctx.user);
  if (person?.status !== 'out') {
    hide();
    stop();
  }
  // An arrival automation on the phone can open this link after the browser was closed.
  if (location.hash === '#check-in' && !document.hidden) {
    history.replaceState(history.state, '', appURL('#house'));
    if (person?.status !== 'in') show(ctx, true);
    else ctx.toast('You’re already checked in.');
  }
  if (previous?.user === ctx.user && previous.status === 'in' && person?.status === 'out')
    save(ctx.user, { ...pref, dismissed: false, leavingUntil: Date.now() + 5 * 60000 });
  previous = { user: ctx.user, status: person?.status };
  if (
    !house ||
    !pref.enabled ||
    person?.status !== 'out' ||
    !navigator.geolocation ||
    document.hidden ||
    !ctx.isCurrent()
  ) {
    stop();
    return;
  }
  const signature = JSON.stringify([ctx.user, house]);
  if (watching === signature) return;
  stop();
  watching = signature;
  watch = navigator.geolocation.watchPosition(
    (position) => {
      if (watching !== signature || !latest?.isCurrent() || document.hidden) return;
      errorMessage = '';
      const zone = houseBoundary(position.coords, house);
      const prefs = preferences(ctx.user);
      if (zone === 'outside') {
        if (prefs.dismissed || prefs.leavingUntil)
          save(ctx.user, { ...prefs, dismissed: false, leavingUntil: 0 });
        hide();
      } else if (zone === 'inside' && !prefs.dismissed && !(prefs.leavingUntil > Date.now())) show(latest);
    },
    (e) => {
      if (watching !== signature) return;
      errorMessage =
        e.code === 1
          ? 'Location access is off in this browser’s permissions.'
          : 'Waiting for a more accurate location.';
      if (e.code === 1) {
        stop();
        save(ctx.user, { ...preferences(ctx.user), enabled: false });
      }
      const info = document.querySelector('[data-arrival-info]');
      if (info) info.textContent = errorMessage;
      const toggle = document.querySelector('[data-arrival-enable]');
      if (toggle && e.code === 1) toggle.textContent = 'Enable on this device';
    },
    { enableHighAccuracy: true, maximumAge: 30000, timeout: 30000 },
  );
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  else if (latest?.isCurrent()) syncArrival(latest);
});

export function renderArrivalSettings(parent, ctx) {
  const house = ctx.state.settings.houseLocation;
  const section = document.createElement('section');
  section.className = 'panel settings-access';
  const enabled = preferences(ctx.user).enabled;
  section.innerHTML =
    '<h2>Arrival check-in</h2><p>Get a reminder to check in when your status is Out and you’re near the house. Your phone checks location while the app is open. Only your confirmed status is shared.</p>' +
    (house
      ? '<p>House radius · ' + house.radius + ' m</p>'
      : '<p>The house coordinates have not been set yet.</p>') +
    '<div class="actions">' +
    (ctx.user === 'Niffe' ? '<button class="btn" data-house-location>Set house location</button>' : '') +
    (house && navigator.geolocation
      ? '<button class="btn" data-arrival-enable>' +
        (enabled ? 'Turn off on this device' : 'Enable on this device') +
        '</button>'
      : '') +
    '</div><p data-arrival-info aria-live="polite"></p><details><summary>Reminders with the app closed</summary><p>Set an arrival reminder for the retreat address in your phone’s reminders or location automation app. Include this link to confirm your return.</p><a class="btn" data-check-link>Check-in link</a></details>';
  parent.append(section);
  section.querySelector('[data-check-link]').href = appURL('#check-in').href;
  section.querySelector('[data-arrival-info]').textContent = errorMessage;
  const toggle = section.querySelector('[data-arrival-enable]');
  if (toggle)
    toggle.onclick = () => {
      const on = !preferences(ctx.user).enabled;
      errorMessage = '';
      save(ctx.user, { enabled: on });
      toggle.textContent = on ? 'Turn off on this device' : 'Enable on this device';
      section.querySelector('[data-arrival-info]').textContent = on
        ? 'Enabled. Your phone checks for your return while your status is Out.'
        : '';
      if (!on) hide();
      syncArrival(ctx);
    };
  const edit = section.querySelector('[data-house-location]');
  if (edit)
    edit.onclick = () => {
      const val = (key) => ctx.escape(house?.[key] ?? '');
      const f = ctx.openDialog(
        'House location',
        '<label class="field">Latitude<input type="number" step="any" min="-90" max="90" name="latitude" required value="' +
          val('latitude') +
          '"></label>' +
          '<label class="field">Longitude<input type="number" step="any" min="-180" max="180" name="longitude" required value="' +
          val('longitude') +
          '"></label>' +
          '<label class="field">Arrival radius in metres<input type="number" step="1" min="50" max="1000" name="radius" required value="' +
          (house?.radius || 150) +
          '"></label>' +
          '<div class="actions"><button class="btn primary">Save house location</button>' +
          (house
            ? '<button type="submit" class="btn" formnovalidate name="clear">Clear location</button>'
            : '') +
          '</div>',
        async (form, button) => {
          const houseLocation =
            button?.name === 'clear'
              ? null
              : Object.fromEntries(
                  ['latitude', 'longitude', 'radius'].map((k) => [k, form.elements[k].valueAsNumber]),
                );
          await ctx.mutate('settings.save', { version: ctx.state.settings.version, houseLocation });
        },
      );
      f.elements.latitude.focus();
    };
}
