import { fromBase64, toBase64 } from "./backup-format.js?v=ff06908153af";
const maxBytes = 3 * 1024 * 1024;
const supported = /* @__PURE__ */ new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/aac",
  "audio/3gpp"
]);
const extensions = {
  webm: "audio/webm",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  aac: "audio/aac",
  "3gp": "audio/3gpp"
};
export function onDialogClosed(form, cleanup) {
  const dialog = form.closest("dialog");
  const end = () => {
    if (form.isConnected && dialog.open) return;
    observer.disconnect();
    dialog.removeEventListener("close", end);
    cleanup();
  };
  const observer = new MutationObserver(end);
  observer.observe(dialog, { childList: true, attributes: true, attributeFilter: ["open"] });
  dialog.addEventListener("close", end);
}
export const voiceFields = `<fieldset class="voice-note"><legend>Voice note <span class="optional">Optional</span></legend><div class="actions">
  <button type="button" class="btn" data-record>Record</button><label class="btn voice-file">Choose audio<input type="file" accept="audio/*,.m4a,.webm,.ogg,.wav,.mp3,.aac,.3gp" data-voice-file></label>
  <button type="button" class="btn" data-voice-load hidden>Play recording</button><button type="button" class="btn" data-voice-remove hidden>Remove audio</button></div>
  <p class="muted" data-voice-status role="status"></p><audio controls preload="none" data-player hidden></audio></fieldset>`;
function audioType(file) {
  var _a, _b;
  let type = file.type.split(";")[0].toLowerCase();
  if (type === "audio/x-m4a") type = "audio/mp4";
  if (type === "audio/mp3") type = "audio/mpeg";
  if (!type || type === "application/octet-stream")
    type = extensions[(_b = (_a = file.name) == null ? void 0 : _a.split(".").at(-1)) == null ? void 0 : _b.toLowerCase()];
  if (!supported.has(type)) throw new Error("Choose an M4A, WebM, Ogg, MP3, WAV, AAC, or 3GP audio file.");
  if (!file.size || file.size > maxBytes) throw new Error("Choose a non-empty recording up to 3 MiB.");
  return type;
}
function message(error) {
  return {
    NotAllowedError: "Microphone access was denied. Allow it in your browser or choose an audio file.",
    NotFoundError: "No microphone found. Choose an audio file.",
    NotReadableError: "The microphone is unavailable. Try again or choose a file."
  }[error.name] || error.message || "Could not record. Choose an audio file.";
}
async function fetchAudio(ctx, entry) {
  var _a;
  const audio = await ctx.api("/api/practice/audio?id=" + encodeURIComponent(entry.id));
  if (audio.user !== ctx.user || ((_a = ctx.isCurrent) == null ? void 0 : _a.call(ctx)) === false)
    throw new Error("The signed-in account changed.");
  return new Blob([fromBase64(audio.data)], { type: audio.type });
}
export function attachVoice(form, ctx, entry) {
  var _a;
  const field = form.querySelector(".voice-note"), rec = field.querySelector("[data-record]"), file = field.querySelector("input"), load = field.querySelector("[data-voice-load]"), remove = field.querySelector("[data-voice-remove]"), player = field.querySelector("audio"), status = field.querySelector("[role=status]");
  let edited, blob, url, recorder, stream, starting = false, ended = false, revision = 0;
  const canRecord = !!(((_a = navigator.mediaDevices) == null ? void 0 : _a.getUserMedia) && window.MediaRecorder);
  const current = () => {
    var _a2, _b;
    return !ended && form.isConnected && ((_a2 = form.closest("dialog")) == null ? void 0 : _a2.open) && ((_b = ctx.isCurrent) == null ? void 0 : _b.call(ctx)) !== false;
  };
  function releasePlayer() {
    player.pause();
    player.removeAttribute("src");
    player.hidden = true;
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function showPlayer(value) {
    releasePlayer();
    url = URL.createObjectURL(value);
    player.src = url;
    player.hidden = false;
  }
  function controls() {
    rec.hidden = !canRecord;
    rec.textContent = (recorder == null ? void 0 : recorder.state) === "recording" ? "Stop recording" : starting ? "Opening microphone\u2026" : "Record";
    rec.disabled = starting;
    const busy = !!recorder || starting;
    file.disabled = busy;
    remove.disabled = busy;
    load.disabled = busy;
    remove.hidden = !(blob || (entry == null ? void 0 : entry.audio) && edited !== null);
    load.hidden = !(entry == null ? void 0 : entry.audio) || edited !== void 0 || !!url;
  }
  function setBlob(value) {
    audioType(value);
    blob = value;
    edited = true;
    revision++;
    showPlayer(value);
    status.textContent = "Recording ready. Save the session to keep it.";
    controls();
  }
  file.onchange = () => {
    try {
      if (file.files[0]) setBlob(file.files[0]);
    } catch (error) {
      status.textContent = message(error);
    }
    file.value = "";
  };
  remove.onclick = () => {
    revision++;
    blob = null;
    edited = null;
    releasePlayer();
    status.textContent = "Audio removed from this draft.";
    controls();
  };
  load.onclick = async () => {
    const rev = revision;
    load.disabled = true;
    try {
      const audio = await fetchAudio(ctx, entry);
      if (current() && rev === revision) {
        showPlayer(audio);
        status.textContent = "";
        await player.play().catch(() => {
        });
      }
    } catch (error) {
      if (current()) status.textContent = message(error);
    } finally {
      if (current()) controls();
    }
  };
  rec.onclick = async () => {
    if (recorder) {
      if (recorder.state === "recording") {
        rec.disabled = true;
        recorder.stop();
      }
      return;
    }
    starting = true;
    controls();
    status.textContent = "";
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!current()) {
        input.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = input;
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(
        (t) => MediaRecorder.isTypeSupported(t)
      );
      const device = new MediaRecorder(stream, {
        ...mimeType ? { mimeType } : {},
        audioBitsPerSecond: 64e3
      });
      recorder = device;
      const chunks = [];
      let bytes = 0, failed = false;
      device.ondataavailable = (e) => {
        if (!e.data.size || !current()) return;
        chunks.push(e.data);
        bytes += e.data.size;
        if (bytes >= maxBytes - 65536 && device.state === "recording") device.stop();
      };
      device.onerror = () => {
        failed = true;
        if (current()) status.textContent = "Recording interrupted. Try again or choose an audio file.";
        if (device.state !== "inactive") device.stop();
      };
      device.onstop = () => {
        var _a2;
        input.getTracks().forEach((track) => track.stop());
        stream = null;
        recorder = null;
        if (!current()) return;
        if (!failed)
          try {
            setBlob(new Blob(chunks, { type: device.mimeType || ((_a2 = chunks[0]) == null ? void 0 : _a2.type) }));
          } catch (e) {
            status.textContent = message(e);
          }
        controls();
      };
      device.start(1e3);
      status.textContent = "Recording\u2026";
    } catch (error) {
      stream == null ? void 0 : stream.getTracks().forEach((track) => track.stop());
      stream = null;
      recorder = null;
      if (current()) status.textContent = message(error);
    } finally {
      starting = false;
      if (current()) controls();
    }
  };
  controls();
  if (!canRecord) status.textContent = "Choose an audio file up to 3 MiB.";
  else if (entry == null ? void 0 : entry.audio) status.textContent = "Recording attached.";
  onDialogClosed(form, () => {
    ended = true;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    stream == null ? void 0 : stream.getTracks().forEach((track) => track.stop());
    blob = null;
    releasePlayer();
  });
  return async () => {
    if (starting || recorder) throw new Error("Stop recording before saving.");
    if (edited === void 0) return {};
    if (edited === null) return { audio: null };
    const value = blob;
    const data = toBase64(new Uint8Array(await value.arrayBuffer()));
    if (!current()) throw new Error("The recording editor was closed.");
    return { audio: { type: audioType(value), data } };
  };
}
export function listenToSession(ctx, entry) {
  const form = ctx.openDialog(
    "Voice note",
    '<p role="status">Loading recording\u2026</p><audio controls hidden></audio>',
    () => {
    }
  );
  let url;
  onDialogClosed(form, () => {
    if (url) {
      form.querySelector("audio").pause();
      URL.revokeObjectURL(url);
    }
  });
  fetchAudio(ctx, entry).then((blob) => {
    var _a;
    if (!form.isConnected || !((_a = form.closest("dialog")) == null ? void 0 : _a.open)) return;
    url = URL.createObjectURL(blob);
    const player = form.querySelector("audio");
    player.src = url;
    player.hidden = false;
    form.querySelector("[role=status]").textContent = entry.start.replace("T", " \xB7 ") + " Auckland";
    player.play().catch(() => {
    });
  }).catch((error) => {
    if (form.isConnected) form.querySelector("[role=status]").textContent = message(error);
  });
}
