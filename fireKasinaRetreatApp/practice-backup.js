import { appRoot } from './app-path.js?v=6a7d981c54ab';
import {
  backupHTML,
  createRecovery,
  decryptPractice,
  encryptPractice,
  readBackupHTML,
  showRecovered,
} from './backup-format.js?v=6a7d981c54ab';
import { onDialogClosed } from './practice-voice.js?v=6a7d981c54ab';
import { shiftDay } from './practice-stats.js?v=6a7d981c54ab';
import {wallMinute} from './time.js?v=6a7d981c54ab';
import { renderJournalMail } from './journal-mail.js?v=6a7d981c54ab';

const storageKey = (ctx) => 'fire-kasina-backup:' + appRoot.pathname + ':' + ctx.user;
const current = (ctx) => !!ctx.user && ctx.isCurrent?.() !== false;
let sequence = 0,
  processing = null,
  fallback = null,
  prepared = null;
const fileName = (day, id) => 'practice-' + (id ? id + '-' : '') + day + '.html';
function readSettings(ctx) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(ctx)));
  } catch {
    return null;
  }
}
function writeSettings(ctx, settings) {
  if (!current(ctx)) throw new Error('The signed-in account changed.');
  try {
    localStorage.setItem(storageKey(ctx), JSON.stringify(settings));
  } catch {
    throw new Error('Browser storage is unavailable. Use Download backup for a manual copy.');
  }
}
function bannerOff() {
  document.querySelector('#practice-backup-due')?.remove();
}
function releasePrepared() {
  if (prepared) URL.revokeObjectURL(prepared.url);
  prepared = null;
}
export function clearBackupSession() {
  sequence++;
  processing = null;
  fallback = null;
  releasePrepared();
  bannerOff();
}
// The first check after midnight covers the complete preceding Auckland calendar day.
// A single cumulative file also covers any missed days and retrospective entries.
export function dailyBackupDay(today, cfg) {
  if (!cfg) return null;
  const day = shiftDay(today, -1);
  return (cfg.firstDay && day < cfg.firstDay) || (cfg.savedDay && day <= cfg.savedDay) ? null : day;
}
export function backupToday(state, instant=Date.now()) {
  return state.sample ? wallMinute(instant).slice(0,10) : state.today;
}
async function folderRecord(key, handle) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('fire-kasina-backup-folders', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('folders');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('folders', handle === undefined ? 'readonly' : 'readwrite'),
        store = tx.objectStore('folders');
      const request =
        handle === undefined ? store.get(key) : handle === null ? store.delete(key) : store.put(handle, key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error || new Error('Could not save the folder permission.'));
    });
  } finally {
    db.close();
  }
}
async function makeArchive(ctx, recovery) {
  const data = await ctx.api('/api/practice/export');
  if (!current(ctx) || data.user !== ctx.user || data.format !== 'fire-kasina-practice-v1')
    throw new Error('Sign in again to export your log.');
  const encrypted = await encryptPractice(data, recovery);
  if (!current(ctx)) throw new Error('The signed-in account changed.');
  return new Blob([backupHTML(encrypted)], { type: 'text/html;charset=utf-8' });
}
function markSaved(ctx, id, day) {
  const cfg = readSettings(ctx);
  if (cfg && cfg.id === id && (!cfg.savedDay || day > cfg.savedDay)) {
    cfg.savedDay = day;
    writeSettings(ctx, cfg);
  }
  fallback = null;
  releasePrepared();
  bannerOff();
}
const passwords = `<label class="field">Backup passphrase<input name="passphrase" type="password" autocomplete="new-password" minlength="12" required></label>
  <label class="field">Confirm passphrase<input name="repeat" type="password" autocomplete="new-password" required></label>
  <p class="muted">Use at least 12 characters. Keep this passphrase to unlock your files.</p>`;
function passphrase(form) {
  if (form.elements.passphrase.value !== form.elements.repeat.value)
    throw new Error('The passphrases differ.');
  return form.elements.passphrase.value;
}
function downloadReady(ctx, blob, cfg, day) {
  const url = URL.createObjectURL(blob),
    name = fileName(day, cfg?.id);
  const form = ctx.openDialog(
    'Encrypted backup ready',
    `<p>Save the HTML file to your device. Open it offline in a browser with your backup passphrase.</p>
    <a class="btn primary" data-backup-download>Download file</a><p class="muted" role="status"></p>
    <button class="btn" type="submit" hidden>I saved the file</button>`,
    () => {
      const due = dailyBackupDay(day, cfg);
      if (due) markSaved(ctx, cfg.id, due);
      ctx.toast('Backup marked as saved.');
    },
  );
  onDialogClosed(form, () => URL.revokeObjectURL(url));
  const anchor = form.querySelector('a');
  anchor.href = url;
  anchor.download = name;
  anchor.onclick = () => {
    form.querySelector('[role=status]').textContent = 'Check Downloads or Save to Files, then confirm.';
    form.querySelector('[type=submit]').hidden = false;
  };
  // Share-sheet export is useful on mobile browsers that preview an HTML download.
  const file = new File([blob], name, { type: 'text/html' });
  if (navigator.canShare?.({ files: [file] })) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.textContent = 'Save or share file';
    anchor.after(button);
    button.onclick = async () => {
      try {
        await navigator.share({ files: [file] });
        if (form.isConnected) {
          form.querySelector('[role=status]').textContent = 'Confirm after saving your file.';
          form.querySelector('[type=submit]').hidden = false;
        }
      } catch (error) {
        if (error.name !== 'AbortError' && form.isConnected)
          form.querySelector('[role=status]').textContent = 'Use Download file to save this backup.';
      }
    };
  }
}
function download(ctx) {
  const cfg = readSettings(ctx);
  ctx.openDialog(
    'Download backup',
    `<p>Includes every private session, note, recording, drawing and photo.</p>${cfg ? '<p class="muted">Uses your daily backup passphrase.</p>' : passwords}
    <button class="btn primary">Prepare encrypted file</button>`,
    async (form) => {
      const recovery = cfg?.recovery || (await createRecovery(passphrase(form)));
      if (!form.isConnected || !current(ctx)) return;
      const blob = await makeArchive(ctx, recovery);
      if (form.isConnected && form.closest('dialog')?.open && current(ctx))
        downloadReady(ctx, blob, cfg, backupToday(ctx.state));
    },
  );
}
function openBackup(ctx) {
  ctx.openDialog(
    'Open backup',
    `<label class="field">Backup file<input type="file" name="backup" accept=".html,text/html" required></label>
    <label class="field">Backup passphrase<input type="password" name="passphrase" autocomplete="off" required></label>
    <p class="muted">Read your sessions, view images and play recordings on this device.</p><button class="btn primary">Unlock file</button>`,
    async (form) => {
      const archive = readBackupHTML(await form.elements.backup.files[0].text());
      const data = await decryptPractice(archive, form.elements.passphrase.value);
      if (!form.isConnected || !form.closest('dialog')?.open || !current(ctx)) return;
      const view = ctx.openDialog('Recovered practice log', '<div class="recovered-backup"></div>', () => {});
      onDialogClosed(view, showRecovered(view.querySelector('.recovered-backup'), data));
    },
  );
}
function dueBanner(ctx, message, file, cfg, day) {
  let banner = document.querySelector('#practice-backup-due');
  if (!banner) {
    banner = document.createElement('aside');
    banner.id = 'practice-backup-due';
    banner.className = 'backup-due';
    document.querySelector('main').before(banner);
  }
  if (banner.dataset.key === message + file?.url) return banner.querySelector('a');
  banner.dataset.key = message + file?.url;
  const span = document.createElement('span');
  span.textContent = message;
  banner.replaceChildren(span);
  if (file) {
    const link = document.createElement('a');
    link.className = 'btn';
    link.href = file.url;
    link.download = fileName(day, cfg.id);
    link.textContent = 'Download file';
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'btn';
    confirm.textContent = 'I saved the file';
    confirm.onclick = () => {
      if (current(ctx)) {
        markSaved(ctx, cfg.id, day);
        ctx.toast('Backup marked as saved.');
      }
    };
    banner.append(link, confirm);
    return link;
  }
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'btn';
  retry.textContent = 'Download backup';
  retry.onclick = () => {
    if (current(ctx)) download(ctx);
  };
  banner.append(retry);
}
export async function checkDailyBackup(ctx) {
  if (!current(ctx) || !ctx.state || document.hidden) return;
  const cfg = readSettings(ctx),
    day = dailyBackupDay(backupToday(ctx.state), cfg);
  if (!day) {
    releasePrepared();
    bannerOff();
    return;
  }
  const key = storageKey(ctx) + ':' + cfg.id + ':' + day;
  if (prepared && prepared.key !== key) releasePrepared();
  if (prepared?.key === key || fallback === key) return;
  if (processing === key) return;
  processing = key;
  const stamp = sequence;
  const valid = () => stamp === sequence && current(ctx) && readSettings(ctx)?.id === cfg.id;
  async function write() {
    if (!valid() || readSettings(ctx)?.savedDay === day) return;
    async function browserFile(attempt) {
      const blob = await makeArchive(ctx, cfg.recovery);
      if (!valid() || readSettings(ctx)?.savedDay === day) return;
      const latest = readSettings(ctx);
      const auto = attempt && latest.attemptDay !== day;
      // Persist the attempt before dispatch to avoid repeated downloads on refresh or another tab.
      if (auto) {
        latest.attemptDay = day;
        writeSettings(ctx, latest);
      }
      releasePrepared();
      prepared = { key, url: URL.createObjectURL(blob) };
      const message = attempt
        ? 'Backup for ' + day + ' · Check Downloads or save the file.'
        : 'Backup for ' + day + ' · Folder access is unavailable.';
      const link = dueBanner(ctx, message, prepared, cfg, day);
      if (auto) link.click();
    }
    if (cfg.mode === 'download') return browserFile(true);
    const dir = await folderRecord(storageKey(ctx));
    if (!dir || (await dir.queryPermission({ mode: 'readwrite' })) !== 'granted') return browserFile(false);
    const blob = await makeArchive(ctx, cfg.recovery);
    if (!valid()) return;
    const file = await dir.getFileHandle(fileName(day, cfg.id), { create: true });
    const stream = await file.createWritable();
    try {
      if (!valid()) {
        await stream.abort();
        return;
      }
      await stream.write(blob);
      if (!valid()) {
        await stream.abort();
        return;
      }
      await stream.close();
    } catch (error) {
      await stream.abort().catch(() => {});
      throw error;
    }
    if (valid()) {
      markSaved(ctx, cfg.id, day);
      ctx.toast('Daily practice backup saved to your folder.');
    }
  }
  try {
    if (navigator.locks) await navigator.locks.request('practice-backup:' + key, write);
    else await write();
  } catch {
    if (valid()) {
      fallback = key;
      dueBanner(ctx, 'Backup for ' + day + ' needs attention.');
    }
  } finally {
    if (processing === key) processing = null;
  }
}
function daily(ctx, render) {
  const cfg = readSettings(ctx),
    folderOK = typeof window.showDirectoryPicker === 'function' && !!window.indexedDB;
  ctx.openDialog(
    'Daily backup',
    `
    <p>After midnight in Auckland, save a cumulative backup for the day that ended. A missed backup runs on your next visit.</p>
    ${ctx.state.sample?'<p class="muted">Test-retreat backups use the actual Auckland date on this device.</p>':''}
    <label class="field">On this device<select name="mode"><option value="download">Attempt a browser download</option>
      ${folderOK ? '<option value="folder" ' + (cfg?.mode === 'folder' ? 'selected' : '') + '>Automatically save to a folder</option>' : ''}</select></label>
    <p class="muted">If the browser blocks the download, tap Download file. Confirm once the file is saved.</p>
    ${cfg ? '<p class="muted">Uses your existing backup passphrase.</p>' : passwords}
    <button class="btn primary">Enable daily backup</button>`,
    async (form) => {
      const mode = form.elements.mode.value;
      const pass = cfg ? null : passphrase(form);
      const handle =
        mode === 'folder'
          ? await window.showDirectoryPicker({ mode: 'readwrite', id: 'retreat-backups' })
          : null;
      const recovery = cfg?.recovery || (await createRecovery(pass));
      if (!form.isConnected || !current(ctx)) return;
      if (handle) await folderRecord(storageKey(ctx), handle);
      writeSettings(ctx, {
        ...cfg,
        recovery,
        mode,
        id: cfg?.id || crypto.randomUUID().slice(0, 12),
        firstDay: cfg?.firstDay || backupToday(ctx.state),
        savedDay: cfg?.savedDay || null,
      });
      clearBackupSession();
      render();
      void checkDailyBackup(ctx);
    },
  );
}
export function backupControls(root, ctx) {
  function render() {
    if (!root.isConnected) return;
    const cfg = readSettings(ctx);
    root.innerHTML = `<section class="panel backup-panel"><h2>Practice backups</h2><p>Download your sessions, notes, recordings, drawings and photos in one encrypted file.</p>
      <div class="actions"><button type="button" class="btn primary" data-download>Download backup</button><button type="button" class="btn" data-open>Open backup</button></div>
      <h3>Daily backup</h3><p>${cfg ? (cfg.mode === 'folder' ? 'Saves to your chosen folder.' : 'Attempts a browser download on this device.') + ' Runs after Auckland midnight when open, or on your next visit.' : 'Off on this device.'}</p>
      ${cfg?.savedDay ? `<p class="muted">Last backup day · ${ctx.escape(cfg.savedDay)}</p>` : ''}
      <div class="actions"><button type="button" class="btn" data-daily>${cfg ? 'Change daily backup' : 'Set up daily backup'}</button>${cfg ? '<button type="button" class="btn" data-off>Turn off</button>' : ''}</div><div data-journal-mail></div></section>`;
    const mail = root.querySelector('[data-journal-mail]');
    renderJournalMail(mail, ctx);
    if (ctx.state.sample?.localOnly) {
      const device = document.createElement('section');
      device.innerHTML = ctx.state.sample.journalCloud
        ? '<h3>On this device</h3><p>This browser keeps an encrypted copy. You can add a session offline while your signed-in practice log is open. Reconnect to edit entries and finish backup. After backup, signing in on another device restores your sessions, recordings and images. A downloaded backup opens separately with your passphrase.</p>'
        : '<h3>On this device</h3><p>Your test journal is encrypted in this browser. Keep a downloaded copy to recover it if you lose the phone or clear site data.</p>';
      mail.before(device);
      if (navigator.storage?.persist && navigator.storage?.persisted) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.textContent = 'Request persistent storage';
        const status = document.createElement('p');
        status.className = 'muted';
        status.setAttribute('role','status');
        device.append(button,status);
        function update(granted) {
          if (!device.isConnected) return;
          button.hidden = granted;
          if (granted) status.textContent = 'Persistent device storage is enabled.';
        }
        navigator.storage.persisted().then(update).catch(()=>{});
        button.onclick = async () => {
          try {
            const granted = await navigator.storage.persist();
            update(granted);
            if (!granted) status.textContent = 'Your browser kept its normal storage policy. Save a backup to Files or Downloads.';
          } catch { status.textContent = 'Your browser could not change its storage policy.'; }
        };
      }
    }
    root.querySelector('[data-download]').onclick = () => download(ctx);
    root.querySelector('[data-open]').onclick = () => openBackup(ctx);
    root.querySelector('[data-daily]').onclick = () => daily(ctx, render);
    root.querySelector('[data-off]')?.addEventListener('click', () => {
      localStorage.removeItem(storageKey(ctx));
      if (window.indexedDB) folderRecord(storageKey(ctx), null).catch(() => {});
      clearBackupSession();
      render();
      ctx.toast('Daily backup turned off.');
    });
  }
  render();
}
