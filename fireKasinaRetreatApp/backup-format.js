// Only the public wrapping key and the passphrase-encrypted recovery key are kept on the device.
export function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768)
    binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(binary);
}
export function fromBase64(text) {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}
async function passwordKey(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function createRecovery(password) {
  if (password.length < 12) throw new Error('Use at least 12 characters for your backup passphrase.');
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const pair = await crypto.subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['wrapKey', 'unwrapKey'],
  );
  const raw = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
  const wrapped = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await passwordKey(password, salt),
    raw,
  );
  new Uint8Array(raw).fill(0);
  return {
    publicKey: await crypto.subtle.exportKey('jwk', pair.publicKey),
    salt: toBase64(salt),
    iv: toBase64(iv),
    privateKey: toBase64(new Uint8Array(wrapped)),
  };
}
export async function encryptPractice(data, recovery) {
  const recipient = await crypto.subtle.importKey(
    'jwk',
    recovery.publicKey,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['wrapKey'],
  );
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const wrapped = await crypto.subtle.wrapKey('raw', key, recipient, { name: 'RSA-OAEP' });
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  bytes.fill(0);
  return {
    format: 'fire-kasina-encrypted-v1',
    salt: recovery.salt,
    recoveryIV: recovery.iv,
    privateKey: recovery.privateKey,
    key: toBase64(new Uint8Array(wrapped)),
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(encrypted)),
  };
}
export async function decryptPractice(archive, password) {
  if (archive?.format !== 'fire-kasina-encrypted-v1')
    throw new Error('Choose a Fire Kasina encrypted backup.');
  try {
    const key = await passwordKey(password, fromBase64(archive.salt));
    const raw = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(archive.recoveryIV) },
      key,
      fromBase64(archive.privateKey),
    );
    const recipient = await crypto.subtle.importKey(
      'pkcs8',
      raw,
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['unwrapKey'],
    );
    new Uint8Array(raw).fill(0);
    const dataKey = await crypto.subtle.unwrapKey(
      'raw',
      fromBase64(archive.key),
      recipient,
      { name: 'RSA-OAEP' },
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(archive.iv) },
      dataKey,
      fromBase64(archive.data),
    );
    const value = JSON.parse(new TextDecoder().decode(plaintext));
    new Uint8Array(plaintext).fill(0);
    if (value.format !== 'fire-kasina-practice-v1' || !Array.isArray(value.entries)) throw new Error();
    return value;
  } catch {
    throw new Error('Could not unlock this backup. Check the passphrase and file.');
  }
}

// Shared by the app and the standalone offline reader. All original note text is rendered as text.
export function showRecovered(parent, data) {
  const urls = [];
  const el = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const summary = el(
    'p',
    data.entries.length + ' ' + (data.entries.length === 1 ? 'session' : 'sessions') + ' · Pacific/Auckland',
  );
  const list = document.createElement('ol');
  for (const row of data.entries) {
    const li = document.createElement('li');
    li.append(el('strong', row.start.replace('T', ' · ') + ' · ' + row.minutes + ' min · ' + row.type));
    if (row.notes) li.append(el('p', row.notes));
    if (row.audio?.data) {
      const bytes = fromBase64(row.audio.data),
        url = URL.createObjectURL(new Blob([bytes], { type: row.audio.type }));
      urls.push(url);
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = url;
      const link = el('a', 'Save recording');
      link.href = url;
      const extensions = {
        'audio/mpeg': 'mp3',
        'audio/mp4': 'm4a',
        'audio/x-wav': 'wav',
        'audio/3gpp': '3gp',
      };
      link.download =
        'session-' + row.id + '.' + (extensions[row.audio.type] || row.audio.type.split('/')[1]);
      li.append(audio, link);
    }
    for (const [index, item] of (row.images || []).entries()) {
      if (!item.data || !['image/png', 'image/jpeg', 'image/webp'].includes(item.type)) continue;
      const url = URL.createObjectURL(new Blob([fromBase64(item.data)], { type: item.type }));
      urls.push(url);
      const figure = el('figure', ''),
        caption = el('figcaption', (item.kind === 'sketch' ? 'Drawing ' : 'Photo ') + (index + 1));
      const image = document.createElement('img');
      image.src = url;
      image.alt = caption.textContent;
      image.loading = 'lazy';
      const link = el('a', 'Save image');
      link.href = url;
      link.download = 'session-' + row.id + '-image-' + (index + 1) + '.' + item.type.split('/')[1];
      figure.append(caption, image, link);
      li.append(figure);
    }
    list.append(li);
  }
  const json = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  urls.push(json);
  const link = el('a', 'Download decrypted JSON');
  link.href = json;
  link.download = 'practice-log.json';
  parent.replaceChildren(summary, link, list);
  return () => {
    urls.forEach((url) => URL.revokeObjectURL(url));
    parent.replaceChildren();
  };
}
function offlineReader() {
  const form = document.querySelector('form'),
    output = document.querySelector('#sessions'),
    status = document.querySelector('[role=status]');
  if (!globalThis.crypto?.subtle) {
    status.textContent =
      'Open this file in a browser with Web Crypto, or select it under Practice log → Backups → Open backup.';
    return;
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = form.querySelector('button');
    submit.disabled = true;
    try {
      const data = await decryptPractice(
        JSON.parse(document.getElementById('encrypted-backup').textContent),
        form.elements.passphrase.value,
      );
      form.reset();
      form.hidden = true;
      status.textContent = '';
      showRecovered(output, data);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
}
export function backupHTML(archive) {
  const payload = JSON.stringify(archive).replace(/</g, '\\u003c');
  const script =
    [fromBase64, passwordKey, decryptPractice, showRecovered, offlineReader]
      .map((fn) => fn.toString())
      .join('\n') + '\nofflineReader();';
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; img-src blob:; form-action 'none'; base-uri 'none'"><title>Private practice backup</title>
<style>:root{color-scheme:dark;font:16px/1.55 system-ui;background:#100d13;color:#f2eaf3}body{max-width:48rem;margin:4vh auto;padding:1.2rem}h1{font-family:Georgia,serif;font-weight:400}input,button{font:inherit;padding:.6rem}a{color:#d4abe3}li{margin:1rem 0;border-top:1px solid #48364c;padding-top:.6rem}p{white-space:pre-wrap;overflow-wrap:anywhere}audio{display:block;max-width:100%;margin-block:.5rem}</style>
<style>figure{margin:1rem 0}figure img{display:block;max-height:65vh;max-width:100%;margin:.5rem 0}</style>
<h1>Private practice backup</h1><form><label>Backup passphrase <input name="passphrase" type="password" required autocomplete="off"></label> <button>Unlock</button></form><p role="status"></p><div id="sessions"></div><noscript>Open this file from Practice log → Backups → Open backup.</noscript><script id="encrypted-backup" type="application/json">${payload}</script><script>${script}</script></html>`;
}
export function readBackupHTML(html) {
  // Read only the data block. A selected file's scripts and markup are never inserted into the app.
  const match = /<script id="encrypted-backup" type="application\/json">([^<]+)<\/script>/.exec(html);
  if (!match) throw new Error('Choose a Fire Kasina backup HTML file.');
  try {
    return JSON.parse(match[1]);
  } catch {
    throw new Error('This backup file is incomplete.');
  }
}
