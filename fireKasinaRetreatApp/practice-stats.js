import { aucklandEpoch } from './time.js?v=6a7d981c54ab';
export const types = ['Seated', 'Walking', 'Other'];
export function shiftDay(date, days) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function dayLabel(date, options) {
  return new Intl.DateTimeFormat('en-NZ', { timeZone: 'UTC', ...options }).format(
    new Date(date + 'T12:00:00Z'),
  );
}
export function duration(minutes) {
  if (minutes < 60) return minutes + ' min';
  const rest = minutes % 60;
  return Math.floor(minutes / 60) + ' h' + (rest ? ' ' + rest + ' min' : '');
}
// Bucket elapsed practice by civil day. Auckland midnights can be 23 or 25 hours apart.
export function summarize(entries, end, length) {
  const start = shiftDay(end, 1 - length);
  const days = Array.from({ length }, (_, index) => {
    const date = shiftDay(start, index);
    return {
      date,
      from: aucklandEpoch(date + 'T00:00'),
      until: aucklandEpoch(shiftDay(date, 1) + 'T00:00'),
      minutes: 0,
      sessions: [],
    };
  });
  const byType = Object.fromEntries(types.map((t) => [t, 0]));
  let total = 0,
    count = 0;
  for (const session of entries) {
    const finish = session.instant + session.minutes * 60000;
    if (session.instant >= days.at(-1).until || finish <= days[0].from) continue;
    count++;
    for (const day of days) {
      const startInstant = Math.max(session.instant, day.from),
        endInstant = Math.min(finish, day.until);
      if (endInstant <= startInstant) continue;
      const minutes = (endInstant - startInstant) / 60000;
      day.sessions.push({ session, startInstant, endInstant, minutes });
      day.minutes += minutes;
      byType[session.type] += minutes;
      total += minutes;
    }
  }
  for (const day of days) day.sessions.sort((a, b) => a.startInstant - b.startInstant);
  return { days, byType, total, count, active: days.filter((d) => d.minutes > 0).length };
}
