const auckland = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Pacific/Auckland',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function wallMinute(ms) {
  return auckland.format(ms).replace(' ', 'T');
}

// Find matching instants on both sides of an offset transition. Choose the first
// occurrence when clocks go back and reject times skipped in spring.
export function aucklandEpoch(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return NaN;
  const wall = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(wall)) return NaN;
  const matches = [];
  for (const probe of [wall - 86400000, wall + 86400000]) {
    const offset = Date.parse(`${wallMinute(probe)}:00Z`) - probe;
    const actual = wall - offset;
    if (wallMinute(actual) === value) matches.push(actual);
  }
  return matches.length ? Math.min(...matches) : NaN;
}
