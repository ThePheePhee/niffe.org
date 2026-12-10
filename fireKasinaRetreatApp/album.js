import { resizedPhoto } from './practice-images.js?v=6a7d981c54ab';
import { toBase64 } from './backup-format.js?v=6a7d981c54ab';

const dateFormat = new Intl.DateTimeFormat('en-NZ', {
  timeZone: 'Pacific/Auckland',
  day: 'numeric',
  month: 'short',
});
function photoDate(value) {
  return dateFormat.format(new Date(value));
}
const dataURL = (data) => 'data:image/jpeg;base64,' + data;
async function jpeg(blob) {
  return toBase64(new Uint8Array(await blob.arrayBuffer()));
}

function share(ctx, refreshAlbum) {
  const id = crypto.randomUUID();
  let selection;
  const form = ctx.openDialog(
    'Share a retreat photo',
    '<p>Everyone signed in to the retreat can see this photo and caption.</p>' +
      '<label class="field">Photo<input type="file" accept="image/*" required name="photo"></label>' +
      '<img class="album-preview" alt="Photo to share" hidden><p data-photo-status class="muted" role="status"></p>' +
      '<label class="field">Caption (optional)<input name="caption" maxlength="160"></label>' +
      '<button class="btn primary" disabled>Share with the retreat</button>',
    async (f) => {
      if (!selection) throw new Error('Choose a photo to share.');
      await ctx.api('/api/album/add', {
        method: 'POST',
        body: { id, ...selection, caption: f.elements.caption.value },
      });
      if (ctx.isCurrent()) {
        ctx.toast('Photo shared with the retreat.');
        await refreshAlbum(true);
      }
    },
  );
  let revision = 0;
  form.elements.photo.onchange = async () => {
    const seq = ++revision,
      file = form.elements.photo.files[0];
    const image = form.querySelector('img'),
      submit = form.querySelector('.btn.primary'),
      status = form.querySelector('[data-photo-status]');
    selection = null;
    image.hidden = true;
    submit.disabled = true;
    if (!file) {
      status.textContent = '';
      return;
    }
    status.textContent = 'Preparing photo…';
    try {
      const blob = await resizedPhoto(file, { maxBytes: 640 * 1024 });
      const thumbnail = await resizedPhoto(blob, { maxBytes: 24 * 1024, maxSide: 360 });
      const [data, thumb] = await Promise.all([jpeg(blob), jpeg(thumbnail)]);
      if (seq !== revision || !ctx.isCurrent() || !form.isConnected) return;
      selection = { data, thumb };
      image.src = dataURL(thumb);
      image.hidden = false;
      submit.disabled = false;
      status.textContent = '';
    } catch (error) {
      if (seq === revision) status.textContent = error.message;
    }
  };
}
function viewPhoto(ctx, photo, refreshAlbum) {
  const form = ctx.openDialog(
    photo.caption || 'Retreat photo',
    '<p class="muted">' +
      ctx.escape(photo.author) +
      ' · ' +
      ctx.escape(photoDate(photo.created)) +
      '</p>' +
      '<img class="album-full" alt=""><p data-read role="status">Loading photo…</p><div class="actions"></div>',
    () => {},
  );
  const actions = form.querySelector('.actions');
  if (photo.author === ctx.user) {
    const remove = document.createElement('button');
    remove.className = 'btn';
    remove.type = 'button';
    remove.textContent = 'Remove from album';
    remove.onclick = () =>
      ctx.openDialog(
        'Remove this photo?',
        '<p>This removes your photo from the shared album for everyone.</p><button class="btn primary">Remove photo</button>',
        async () => {
          await ctx.api('/api/album/delete', { method: 'POST', body: { id: photo.id } });
          if (ctx.isCurrent()) {
            ctx.toast('Photo removed.');
            await refreshAlbum(true);
          }
        },
      );
    actions.append(remove);
  }
  ctx
    .api('/api/album/photo?id=' + encodeURIComponent(photo.id))
    .then((result) => {
      if (!form.isConnected || !ctx.isCurrent() || result.user !== ctx.user) return;
      const image = form.querySelector('img');
      image.alt = photo.caption || 'Photo shared by ' + photo.author;
      image.src = dataURL(result.data);
      form.querySelector('[data-read]').remove();
      const download = document.createElement('a');
      download.className = 'btn';
      download.download = 'retreat-' + photo.id + '.jpg';
      download.href = image.src;
      download.textContent = 'Download photo';
      actions.prepend(download);
    })
    .catch((error) => {
      if (form.isConnected) form.querySelector('[data-read]').textContent = error.message;
    });
}
export function renderAlbum(root, ctx) {
  const existing = root.querySelector('[data-album]');
  if (existing) {
    existing.refreshAlbum();
    return;
  }
  root.innerHTML =
    '<section data-album><div class="album-head"><h1>Retreat photo album</h1><button class="btn primary" data-share>Share a photo</button></div>' +
    '<p class="muted" data-album-status role="status">Loading album…</p><div class="album-grid"></div><div class="actions" data-pager></div></section>';
  const section = root.firstElementChild,
    status = section.querySelector('[data-album-status]'),
    grid = section.querySelector('.album-grid');
  let offset = 0,
    seq = 0,
    loaded = '';
  const refreshAlbum = async (first = false) => {
    if (first) offset = 0;
    const stamp = ++seq;
    try {
      const { photos, user } = await ctx.api('/api/album?offset=' + offset);
      if (stamp !== seq || !section.isConnected || user !== ctx.user || !ctx.isCurrent()) return;
      const hash = offset + '|' + photos.map((p) => p.id).join('|');
      const message = photos.length
        ? ''
        : offset
          ? 'You’ve reached the end of the album.'
          : 'The first photo you share will appear here.';
      if (status.textContent !== message) status.textContent = message;
      if (loaded === hash) return;
      loaded = hash;
      grid.replaceChildren();
      for (const photo of photos) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'album-card';
        const image = document.createElement('img');
        image.src = dataURL(photo.thumb);
        image.alt = photo.caption || 'Photo shared by ' + photo.author;
        const description = document.createElement('span');
        description.textContent = photo.caption || 'Retreat photo';
        const by = document.createElement('small');
        by.textContent = photo.author + ' · ' + photoDate(photo.created);
        button.append(image, description, by);
        button.onclick = () => viewPhoto(ctx, photo, refreshAlbum);
        grid.append(button);
      }
      const pager = section.querySelector('[data-pager]');
      pager.replaceChildren();
      for (const [label, delta, enabled] of [
        ['Previous photos', -12, offset > 0],
        ['More photos', 12, photos.length === 12],
      ]) {
        if (!enabled) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.textContent = label;
        button.onclick = () => {
          offset += delta;
          refreshAlbum();
        };
        pager.append(button);
      }
    } catch (error) {
      if (section.isConnected && stamp === seq) status.textContent = error.message;
    }
  };
  section.refreshAlbum = refreshAlbum;
  section.querySelector('[data-share]').onclick = () => share(ctx, refreshAlbum);
  refreshAlbum();
}
