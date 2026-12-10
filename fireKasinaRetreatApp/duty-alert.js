const dateLabel = new Intl.DateTimeFormat("en-NZ", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC"
});
export function dutyAlert(gap) {
  const date = dateLabel.format(/* @__PURE__ */ new Date(gap.date + "T12:00:00Z"));
  const roles = gap.missing.map((role) => "a " + role.toLowerCase()).join(" and ");
  const headline = gap.name + " needs " + roles + ".";
  const when = date + (gap.time ? " \xB7 " + gap.time + " Auckland time" : "");
  return { headline, when, title: "Test notification", body: headline + "\n" + when };
}
