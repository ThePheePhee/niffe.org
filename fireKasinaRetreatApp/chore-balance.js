// The calendar supplies effective Auckland civil dates/times, including occurrence edits.
export function choreBalance({ duties, people, now }) {
  const rows = people.map(({ name }) => ({ name, earlier: 0, upcoming: 0, total: 0 }));
  const byName = new Map(rows.map((row) => [row.name, row]));
  const today = now.slice(0, 10);
  for (const duty of duties) {
    if (duty.cancelled || (duty.kind !== 'meal' && duty.kind !== 'house')) continue;
    const earlier = duty.kind === 'house' ? duty.date < today : duty.date + 'T' + duty.time < now;
    const assigned = duty.kind === 'meal' ? [duty.cook, duty.cleaner] : [duty.cleaner];
    for (const name of assigned) {
      const row = byName.get(name);
      if (!row) continue;
      row[earlier ? 'earlier' : 'upcoming']++;
      row.total++;
    }
  }
  const minimum = rows.length ? Math.min(...rows.map((row) => row.total)) : 0;
  const candidates = rows.filter((row) => row.total === minimum).map((row) => row.name);
  const equal = candidates.length === rows.length;
  return { rows, minimum, equal, suggestions: equal ? [] : candidates };
}
