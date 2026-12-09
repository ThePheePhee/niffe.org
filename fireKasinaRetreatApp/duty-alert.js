const dateLabel = new Intl.DateTimeFormat('en-NZ', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

// Calendar gaps already contain Auckland civil dates and effective meal times.
export function dutyAlert(gap) {
  const date = dateLabel.format(new Date(gap.date + 'T12:00:00Z'));
  const roles = gap.missing.map((role) => 'a ' + role.toLowerCase()).join(' and ');
  const headline = gap.name + ' needs ' + roles + '.';
  const when = date + (gap.time ? ' · ' + gap.time + ' Auckland time' : '');
  return { headline, when, title: 'Test notification', body: headline + '\n' + when };
}
