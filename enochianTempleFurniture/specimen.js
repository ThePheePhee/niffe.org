const NS = 'http://www.w3.org/2000/svg';
const editions = new Map();

async function read(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load ' + url);
  return response;
}

async function readInk(url) {
  const response = await read(url);
  const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  const paths = new Map();
  for (const path of svg.querySelectorAll('path[data-location]')) {
    paths.set(path.getAttribute('data-location'), path);
  }
  return {paths, frame: svg.documentElement.getAttribute('viewBox')};
}

function edition(assets) {
  if (!editions.has(assets.enochian)) {
    const loading = Promise.all([
      read(assets.reading).then(response => response.json()),
      readInk(assets.roman), readInk(assets.enochian),
    ]).then(([reading, roman, enochian]) => {
      const byCharacter = new Map();
      for (const item of reading.occurrences) {
        if (!roman.paths.has(item.id) || !enochian.paths.has(item.id))
          throw new Error('Missing occurrence ' + item.id);
        if (!byCharacter.has(item.letter)) byCharacter.set(item.letter, []);
        byCharacter.get(item.letter).push(item);
      }
      return {roman, enochian, byCharacter};
    }).catch(error => { editions.delete(assets.enochian); throw error; });
    editions.set(assets.enochian, loading);
  }
  return editions.get(assets.enochian);
}

function element(tag, attributes) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function positionName(record) {
  const cell = record.id.match(/^([A-H]\d+)-[ln]?(\d+)$/);
  if (cell) return cell[1] + ' · ' + (record.kind === 'number' ? 'numeral' : 'letter') + ' ' + cell[2];
  const reviewed = record.id.match(/^([A-H]\d+)-E-review$/);
  return reviewed ? reviewed[1] + ' · barred E' : record.id;
}

function tableSource(path) {
  const source = path.getAttribute('data-table-source');
  if (!source) return '';
  if (source.startsWith('studio-')) return 'Workshop drawing after Dee’s named alphabet';
  const centre = source.match(/^centre-(\d+)-(\d+)-/);
  if (centre) return 'Holy Table centre, row ' + centre[1] + ', column ' + centre[2];
  const edge = source.match(/^(top|bottom|left|right)-(\d+)(-prick-restored)?$/);
  if (!edge) return '';
  return 'Holy Table ' + edge[1] + ' border, cell ' + Number(edge[2]) +
    (edge[3] ? ' (point restored)' : '');
}

export function mountSpecimen(root) {
  const character = root.querySelector('#specimen-character');
  const position = root.querySelector('#specimen-position');
  const controls = root.querySelector('.specimen-controls');
  const drawings = root.querySelector('.specimen-drawings');
  const figures = [...drawings.querySelectorAll('figure')];
  const status = root.querySelector('[role="status"]');
  let assets, current, preferred;

  function showOccurrence() {
    const record = current.byCharacter.get(character.value)[position.selectedIndex];
    const roman = current.roman.paths.get(record.id);
    const angelic = current.enochian.paths.get(record.id);
    const isNumber = record.kind === 'number';
    figures[1].hidden = isNumber;
    figures[0].querySelector('figcaption').textContent = isNumber ? 'Numeral ' + record.letter + ' · both scripts' : 'Roman · ' + record.letter;
    const caption = figures[1].querySelector('figcaption');
    caption.textContent = 'Enochian · ' + (angelic.getAttribute('data-name') || record.letter);
    const source = tableSource(angelic);
    if (source) caption.append(document.createElement('br'), source);
    // The two outlines retain the same origin, scale and orientation they have
    // on the plate. Measure their union so even angled or overhanging strokes fit.
    const bounds = [];
    const visible = isNumber ? [roman] : [roman, angelic];
    visible.forEach((original, i) => {
      const path = document.importNode(original, true);
      path.setAttribute('fill-rule', 'evenodd');
      const svg = figures[i].querySelector('svg');
      svg.replaceChildren(path);
      bounds.push(path.getBBox());
    });
    const left = Math.min(...bounds.map(b => b.x));
    const top = Math.min(...bounds.map(b => b.y));
    const width = Math.max(...bounds.map(b => b.x + b.width)) - left;
    const height = Math.max(...bounds.map(b => b.y + b.height)) - top;
    const margin = Math.max(1, Math.max(width, height) * .15);
    const crop = [left - margin, top - margin, width + 2 * margin, height + 2 * margin];
    figures.slice(0, visible.length).forEach(f => f.querySelector('svg').setAttribute('viewBox', crop.join(' ')));

    const map = figures[2].querySelector('svg');
    const frame = current.roman.frame.split(/\s+/).map(Number);
    map.setAttribute('viewBox', current.roman.frame);
    const miniature = element('image', {href: assets.roman, x: frame[0], y: frame[1], width: frame[2], height: frame[3]});
    // Keep the position marker visible even for a tiny subscript.
    const side = Math.max(width, height, frame[2] * .075);
    const marker = {x: left + (width - side) / 2, y: top + (height - side) / 2, width: side, height: side, 'vector-effect': 'non-scaling-stroke'};
    map.replaceChildren(miniature, element('rect', {...marker, class: 'marker-outline'}), element('rect', {...marker, class: 'marker'}));
    preferred = {planet: assets.planet, char: record.letter, id: record.id};
  }

  function listPositions(selectedId) {
    const choices = current.byCharacter.get(character.value);
    position.replaceChildren(...choices.map(item => new Option(positionName(item), item.id)));
    if (choices.some(item => item.id === selectedId)) position.value = selectedId;
    showOccurrence();
  }

  async function showEdition() {
    const requested = assets;
    if (!requested || !root.open || root.hidden) return;
    status.textContent = 'Loading the lettering…';
    try {
      const loaded = await edition(requested);
      if (assets !== requested || !root.open) return;
      current = loaded;
      const letters = [...current.byCharacter.keys()].sort((a, b) => a.localeCompare(b, 'en'));
      const groups = ['letter', 'number'].map(kind => {
        const group = document.createElement('optgroup');
        group.label = kind === 'letter' ? 'Letters' : 'Numerals';
        for (const letter of letters) {
          const item = current.byCharacter.get(letter)[0];
          if (item.kind !== kind) continue;
          const name = current.enochian.paths.get(item.id).getAttribute('data-name');
          group.append(new Option(name ? letter + ' · ' + name : letter, letter));
        }
        return group;
      });
      character.replaceChildren(...groups.filter(group => group.childElementCount));
      const prior = preferred?.planet === requested.planet ? preferred : null;
      character.value = [prior?.char, 'E', 'e', character.options[0]?.value].find(key => current.byCharacter.has(key));
      controls.hidden = false;
      drawings.hidden = false;
      listPositions(prior?.id);
      status.textContent = '';
    } catch {
      if (assets !== requested) return;
      status.textContent = 'The specimen could not be loaded. Close and reopen it to try again.';
    }
  }

  character.addEventListener('change', () => listPositions());
  position.addEventListener('change', showOccurrence);
  root.addEventListener('toggle', () => { if (root.open) showEdition(); });
  return next => {
    root.hidden = !next;
    if (assets?.enochian === next?.enochian) return;
    assets = next;
    current = null;
    controls.hidden = true;
    drawings.hidden = true;
    status.textContent = '';
    if (next && root.open) showEdition();
  };
}
