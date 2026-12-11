import { fromBase64, toBase64 } from "./backup-format.js?v=bdeeb6ca3145";
import { onDialogClosed } from "./practice-voice.js?v=bdeeb6ca3145";
const limit = 6, byteLimit = 1024 * 1024, paper = "#151018";
const allowed = /* @__PURE__ */ new Set(["image/png", "image/jpeg", "image/webp"]);
export const imageFields = `<fieldset class="practice-images"><legend>Drawings and photos <span class="optional">Optional</span></legend>
  <div data-thumbs class="practice-thumbs"></div>
  <div class="actions"><button type="button" class="btn" data-draw>Create drawing</button>
  <label class="btn voice-file">Choose photos<input data-photos type="file" accept="image/*" multiple></label></div>
  <p class="muted" data-images-status role="status"></p><div data-sketch></div></fieldset>`;
const canvasBlob = (canvas, type, quality) => new Promise(
  (resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Could not save this image.")), type, quality)
);
function button(label, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn";
  b.textContent = label;
  b.onclick = fn;
  return b;
}
async function decode(url) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    throw new Error("This image format could not be opened. Choose a JPEG, PNG or WebP photo.");
  }
  return image;
}
export async function resizedPhoto(file, { maxSide = 1600, maxBytes = byteLimit } = {}) {
  if (file.type === "image/svg+xml" || /\.svgz?$/i.test(file.name))
    throw new Error("Choose a photo rather than an SVG document.");
  const url = URL.createObjectURL(file);
  try {
    const image = await decode(url), canvas = document.createElement("canvas");
    let size = Math.min(maxSide, Math.max(image.naturalWidth, image.naturalHeight));
    while (size >= 1) {
      const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const pen = canvas.getContext("2d");
      pen.fillStyle = "#ffffff";
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await canvasBlob(canvas, "image/jpeg", 0.83);
      if (blob.size <= maxBytes) return blob;
      size = Math.floor(size * 0.75);
    }
    throw new Error("This photo could not be resized. Try another photo.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function ownImage(ctx, entry, meta) {
  var _a;
  const image = await ctx.api(
    "/api/practice/image?id=" + encodeURIComponent(entry.id) + "&image=" + encodeURIComponent(meta.id)
  );
  if (((_a = ctx.isCurrent) == null ? void 0 : _a.call(ctx)) === false || image.user !== ctx.user)
    throw new Error("The signed-in account changed.");
  if (!allowed.has(image.type)) throw new Error("Unsupported image format.");
  return new Blob([fromBase64(image.data)], { type: image.type });
}
function drawingTools(host, initial, onAttach, onCancel, report) {
  host.innerHTML = `<div class="sketch-toolbar"><label>Ink<input type="color" value="#f5b47c" data-ink></label>
    <label>Stroke<select data-width><option value="2">Fine</option><option value="5" selected>Medium</option><option value="12">Bold</option></select></label>
    <button class="btn" type="button" data-undo>Undo</button></div>
    <div class="sketch-surface"><canvas width="720" height="480" tabindex="0" aria-label="Drawing canvas" aria-describedby="drawing-keys"></canvas><i class="sketch-cursor" hidden></i></div>
    <p id="drawing-keys" class="sketch-help">Arrow keys move the pen. Space toggles drawing. Enter adds a dot.</p>
    <div class="actions"><button class="btn primary" type="button" data-attach>Attach drawing</button><button class="btn" type="button" data-cancel>Discard changes</button></div>`;
  const canvas = host.querySelector("canvas"), pen = canvas.getContext("2d"), cursor = host.querySelector("i");
  const strokes = [];
  let active = null, pointer = null, keyboard = false, x = 360, y = 240;
  function draw() {
    pen.fillStyle = paper;
    pen.fillRect(0, 0, 720, 480);
    if (initial) pen.drawImage(initial, 0, 0, 720, 480);
    for (const s of strokes) {
      pen.strokeStyle = s.ink;
      pen.fillStyle = s.ink;
      pen.lineWidth = s.width;
      pen.lineCap = "round";
      pen.lineJoin = "round";
      const p = s.points[0];
      pen.beginPath();
      pen.arc(p.x, p.y, s.width / 2, 0, Math.PI * 2);
      pen.fill();
      if (s.points.length > 1) {
        pen.beginPath();
        pen.moveTo(p.x, p.y);
        for (const next of s.points.slice(1)) pen.lineTo(next.x, next.y);
        pen.stroke();
      }
    }
    host.querySelector("[data-undo]").disabled = !strokes.length;
    host.querySelector("[data-attach]").disabled = !strokes.length;
    cursor.style.left = 100 * x / 720 + "%";
    cursor.style.top = 100 * y / 480 + "%";
  }
  function start() {
    active = {
      ink: host.querySelector("[data-ink]").value,
      width: Number(host.querySelector("[data-width]").value),
      points: [{ x, y }]
    };
    strokes.push(active);
  }
  function move(event) {
    const bounds = canvas.getBoundingClientRect();
    x = Math.max(0, Math.min(720, (event.clientX - bounds.left) * 720 / bounds.width));
    y = Math.max(0, Math.min(480, (event.clientY - bounds.top) * 480 / bounds.height));
  }
  canvas.onpointerdown = (e) => {
    if (pointer !== null || e.button !== 0) return;
    e.preventDefault();
    pointer = e.pointerId;
    keyboard = false;
    cursor.hidden = true;
    canvas.setPointerCapture(pointer);
    move(e);
    start();
    draw();
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== pointer || !active) return;
    const prev = active.points.at(-1);
    move(e);
    active.points.push({ x, y });
    pen.beginPath();
    pen.moveTo(prev.x, prev.y);
    pen.lineTo(x, y);
    pen.stroke();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) {
      pointer = null;
      active = null;
    }
  };
  canvas.onfocus = () => {
    cursor.hidden = false;
    draw();
  };
  canvas.onblur = () => {
    cursor.hidden = true;
    keyboard = false;
    active = null;
  };
  canvas.onkeydown = (e) => {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Enter"].includes(e.key)) return;
    e.preventDefault();
    cursor.hidden = false;
    if (e.key === " ") {
      if (e.repeat) return;
      keyboard = !keyboard;
      if (keyboard) start();
      else active = null;
    } else if (e.key === "Enter") {
      start();
      keyboard = false;
      active = null;
    } else {
      const step = e.shiftKey ? 12 : 3;
      x = Math.max(0, Math.min(720, x + (e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0)));
      y = Math.max(0, Math.min(480, y + (e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0)));
      if (keyboard && active) active.points.push({ x, y });
    }
    draw();
  };
  host.querySelector("[data-undo]").onclick = () => {
    strokes.pop();
    active = null;
    keyboard = false;
    draw();
  };
  host.querySelector("[data-cancel]").onclick = onCancel;
  host.querySelector("[data-attach]").onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      const blob = await canvasBlob(canvas, "image/png");
      if (blob.size > byteLimit)
        throw new Error("This drawing exceeds 1 MiB. Undo a stroke before attaching it.");
      onAttach(blob);
    } catch (error) {
      report(error.message);
      draw();
    }
  };
  draw();
  return () => strokes.length > 0;
}
export function attachImages(form, ctx, entry) {
  const field = form.querySelector(".practice-images"), list = field.querySelector("[data-thumbs]"), sketch = field.querySelector("[data-sketch]"), status = field.querySelector("[data-images-status]"), pick = field.querySelector("[data-photos]"), draw = field.querySelector("[data-draw]");
  const rows = ((entry == null ? void 0 : entry.images) || []).map((image) => ({ ...image }));
  let changed = false, busy = false, drawing = null, ended = false;
  const live = () => {
    var _a, _b;
    return !ended && form.isConnected && ((_a = form.closest("dialog")) == null ? void 0 : _a.open) && ((_b = ctx.isCurrent) == null ? void 0 : _b.call(ctx)) !== false;
  };
  const say = (text) => {
    if (live()) status.textContent = text;
  };
  function finish() {
    drawing = null;
    sketch.replaceChildren();
    controls();
  }
  function controls() {
    pick.disabled = busy || !!drawing || rows.length >= limit;
    draw.disabled = pick.disabled;
  }
  async function edit(item) {
    if (busy || drawing) return;
    busy = true;
    controls();
    try {
      const base = item ? await decode(item.url) : null;
      if (!live()) return;
      drawing = drawingTools(
        sketch,
        base,
        (blob) => {
          if (!live()) return;
          const row = { kind: "sketch", blob, url: URL.createObjectURL(blob) };
          if (item) {
            URL.revokeObjectURL(item.url);
            rows[rows.indexOf(item)] = row;
          } else rows.push(row);
          changed = true;
          finish();
          listRows();
          say("Drawing attached to this draft.");
        },
        () => {
          finish();
          say("Drawing editor closed.");
        },
        say
      );
      sketch.querySelector("canvas").focus();
      say("");
    } catch (error) {
      say(error.message);
    } finally {
      busy = false;
      controls();
    }
  }
  function listRows() {
    list.replaceChildren();
    rows.forEach((item, index) => {
      const figure = document.createElement("figure"), caption = document.createElement("figcaption"), area = document.createElement("div");
      const name = (item.kind === "sketch" ? "Drawing" : "Photo") + " " + (index + 1);
      caption.textContent = name;
      figure.append(caption);
      area.className = "actions";
      if (item.url) {
        const image = new Image();
        image.src = item.url;
        image.alt = name;
        figure.prepend(image);
      }
      if (item.kind === "sketch" && item.url) area.append(button("Edit", () => edit(item)));
      const remove = button("Remove", () => {
        if (busy || drawing) {
          say("Finish the current image before removing another.");
          return;
        }
        rows.splice(rows.indexOf(item), 1);
        if (item.url) URL.revokeObjectURL(item.url);
        changed = true;
        listRows();
        say(name + " removed from this draft.");
      });
      remove.setAttribute("aria-label", "Remove " + name);
      area.append(remove);
      figure.append(area);
      list.append(figure);
    });
    controls();
  }
  for (const item of rows)
    ownImage(ctx, entry, item).then((blob) => {
      if (!live() || !rows.includes(item)) return;
      item.url = URL.createObjectURL(blob);
      listRows();
    }).catch((error) => say(error.message));
  pick.onchange = async () => {
    const files = [...pick.files];
    pick.value = "";
    if (files.length + rows.length > limit) {
      say("Choose up to six images per session.");
      return;
    }
    busy = true;
    controls();
    try {
      for (const file of files) {
        const blob = await resizedPhoto(file);
        if (!live()) return;
        rows.push({ kind: "photo", blob, url: URL.createObjectURL(blob) });
        changed = true;
        listRows();
      }
      say("Photos attached to this draft.");
    } catch (error) {
      say(error.message);
    } finally {
      busy = false;
      if (live()) controls();
    }
  };
  draw.onclick = () => edit(null);
  listRows();
  onDialogClosed(form, () => {
    ended = true;
    rows.forEach((row) => {
      if (row.url) URL.revokeObjectURL(row.url);
    });
    rows.length = 0;
  });
  return async () => {
    if (busy) throw new Error("Wait for the image to finish processing.");
    if (drawing == null ? void 0 : drawing()) throw new Error("Attach the drawing or discard it before saving.");
    if (!changed) return {};
    const images = await Promise.all(
      rows.map(
        async (row) => row.blob ? {
          kind: row.kind,
          type: row.blob.type,
          data: toBase64(new Uint8Array(await row.blob.arrayBuffer()))
        } : { id: row.id }
      )
    );
    if (!live()) throw new Error("The image editor was closed.");
    return { images };
  };
}
export function viewImages(ctx, entry) {
  const form = ctx.openDialog("Session images", '<div class="practice-gallery"></div>', () => {
  }), host = form.querySelector(".practice-gallery"), urls = [];
  onDialogClosed(form, () => urls.forEach((url) => URL.revokeObjectURL(url)));
  for (const [i, item] of entry.images.entries()) {
    const box = document.createElement("figure"), caption = document.createElement("figcaption");
    caption.textContent = (item.kind === "sketch" ? "Drawing " : "Photo ") + (i + 1);
    box.append(caption);
    host.append(box);
    ownImage(ctx, entry, item).then((blob) => {
      var _a;
      if (!form.isConnected || !((_a = form.closest("dialog")) == null ? void 0 : _a.open)) return;
      const url = URL.createObjectURL(blob), img = new Image();
      urls.push(url);
      img.src = url;
      img.alt = caption.textContent;
      box.append(img);
    }).catch((error) => {
      if (form.isConnected) box.append(document.createTextNode(error.message));
    });
  }
}
