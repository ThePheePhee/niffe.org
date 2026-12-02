const surfaces = new Map();
const editions = {
  engraved: 'wax', flush: 'wax-flush',
  'roman-engraved': 'roman-wax', 'roman-flush': 'roman-wax-flush'
};
const sampleRate = 12;
const baseColours = [[203, 151, 74], [146, 43, 53], [38, 36, 39]];
const reflections = [[86, 76, 54], [42, 32, 33], [15, 14, 15]];

async function readSurface(edition) {
  const image = new Image();
  image.src = 'studies/' + editions[edition] + '-surface.png';
  await image.decode();
  const width = image.naturalWidth, height = image.naturalHeight;
  const sampler = document.createElement('canvas');
  sampler.width = width;
  sampler.height = height;
  const context = sampler.getContext('2d', {willReadFrequently: true});
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, width, height).data;
  const z = new Float32Array(width * height), materials = new Uint8Array(z.length);
  for (let i = 0; i < z.length; i++) {
    z[i] = (256 * data[4 * i] + data[4 * i + 1]) / 1000;
    materials[i] = Math.round(data[4 * i + 2] / 127.5);
  }
  const normals = new Float32Array(z.length * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    const dx = (z[y * width + Math.max(0, x - 1)] - z[y * width + Math.min(width - 1, x + 1)]) * sampleRate / 2;
    const dy = (z[Math.max(0, y - 1) * width + x] - z[Math.min(height - 1, y + 1) * width + x]) * sampleRate / 2;
    const scale = 1 / Math.hypot(dx, dy, 1);
    normals.set([dx * scale, dy * scale, scale], i * 3);
  }
  return {width, height, z, materials, normals};
}

function paint(canvas, field, degrees) {
  const {width, height, z, materials, normals} = field;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d'), out = ctx.createImageData(width, height);
  const angle = degrees * Math.PI / 180, ca = Math.cos(angle), sa = Math.sin(angle);
  const lx = .866 * ca, ly = .866 * sa, lz = .5;
  const halfLength = Math.hypot(lx, ly, lz + 1);
  const steps = [2, 5, 10, 18, 29, 44, 62].map(d =>
    [Math.round(d * ca), Math.round(d * sa), d * .57735 / sampleRate]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, material = materials[i], n = 3 * i;
    const nx = normals[n], ny = normals[n + 1], nz = normals[n + 2];
    const dot = nx * lx + ny * ly + nz * lz;
    const gloss = Math.pow(Math.max(0, (dot + nz) / halfLength), material === 1 ? 15 : 37);
    let cover = 0;
    for (const [dx, dy, rise] of steps) {
      const sx = x + dx, sy = y + dy;
      if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
        cover = Math.max(cover, z[sy * width + sx] - z[i] - rise);
      }
    }
    // Trace the view reflection to one broad softbox. Its reflection moves
    // across a completely flat face and bends around the rolled edge of wax.
    const rz = 2 * nz * nz - 1;
    let card = 0;
    if (rz > .01) {
      const distance = (38 - z[i]) / rz;
      const u = (x - width / 2) / sampleRate + 2 * nx * nz * distance;
      const v = (y - height / 2) / sampleRate + 2 * ny * nz * distance;
      const across = (u * ca + v * sa - 13) / (material === 1 ? 13 : 8);
      const along = (-u * sa + v * ca) / 31;
      card = .75 * Math.exp(-.5 * (across * across + along ** 4));
    }
    const illumination = (.54 + .66 * Math.max(0, dot)) * (1 - .42 * Math.min(1, cover * 1.5));
    const shine = (gloss + card) * (1 - .8 * Math.min(1, cover));
    for (let channel = 0; channel < 3; channel++) {
      out.data[4 * i + channel] = baseColours[material][channel] * illumination + reflections[material][channel] * shine;
    }
    out.data[4 * i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
}

export async function inspectWax(element, edition = 'engraved') {
  if (element.dataset.surfaceEdition === edition && element.dataset.loaded) return;
  const input = element.querySelector('input'), canvas = element.querySelector('canvas'), status = element.querySelector('output');
  element.dataset.surfaceEdition = edition;
  element.dataset.loaded = 'pending';
  element.setAttribute('aria-busy', 'true');
  input.oninput = null;
  if (!surfaces.has(edition)) surfaces.set(edition, readSurface(edition));
  try {
    const field = await surfaces.get(edition);
    if (!element.isConnected || element.dataset.surfaceEdition !== edition) return;
    const draw = () => {
      if (element.dataset.surfaceEdition !== edition) return;
      paint(canvas, field, Number(input.value));
      status.textContent = input.value + '°';
    };
    let pending = false;
    input.oninput = () => {
      if (!pending) {
        pending = true;
        requestAnimationFrame(() => { pending = false; draw(); });
      }
    };
    draw();
    element.dataset.loaded = 'true';
    element.setAttribute('aria-busy', 'false');
  } catch {
    surfaces.delete(edition);
    if (element.dataset.surfaceEdition !== edition) return;
    delete element.dataset.loaded;
    element.setAttribute('aria-busy', 'false');
    status.textContent = 'Open the seam detail to inspect the surface.';
  }
}
