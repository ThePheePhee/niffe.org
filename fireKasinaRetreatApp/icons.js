const paths = {
  "pre-retreat": "M8 5H5v16h14V5h-3M9 3h6v4H9zM8 11h8m-8 4h6",
  album: "M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M17 8a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0z",
  house: "M3 10.5 12 3l9 7.5M5.5 9v11h13V9M10 20v-6h4v6",
  calendar: "M4 6h16v15H4zM4 10h16M8 3v6m8-6v6",
  shopping: "M3 9h18l-2 11H5L3 9zm4 0 4-6m6 6-4-6M9 12v5m6-5v5",
  walks: "M9 16c-1.5 1.7-1 4 1.3 4 1.4 0 1.8-.7 3.2-.3 2.7 1.2 4.4-.8 3-3-1.1-1.7-2.2-3.7-3.8-3.7S10.4 14.3 9 16zM4 10c-1-2.8 1.8-3.5 3-.9 1.2 2.7-1.9 3.5-3 .9zm4-5c-.8-3 2.2-3.6 3-.6.8 2.8-2.3 3.5-3 .6zm6 0c.8-3 3.8-2.3 3 .6-.8 2.9-3.8 2.4-3-.6zm4 5c1.1-2.8 4-1.9 2.8.8-1.1 2.6-3.9 1.8-2.8-.8z",
  practice: "M4 5.5C7 4 10 4.5 12 6c2-1.5 5-2 8-.5v14c-3-1.4-6-1-8 .5-2-1.5-5-1.9-8-.5v-14zM12 6v14",
  settings: "M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6m4 4v6",
  lock: "M6.5 10h11v10h-11zM9 10V7a3 3 0 016 0v3M12 14v2",
  pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0114 0z M14 10a2 2 0 11-4 0 2 2 0 014 0z",
  user: "M16 8a4 4 0 11-8 0 4 4 0 018 0zM4 21a8 8 0 0116 0",
  key: "M14 13a5 5 0 115-5 5 5 0 01-5 5zm-4-1-7 7v2h3v-3h3v-2l3-3",
  eye: "M2 12s3.4-6 10-6 10 6 10 6-3.4 6-10 6S2 12 2 12zm13 0a3 3 0 11-6 0 3 3 0 016 0z",
  plus: "M12 5v14M5 12h14",
  previous: "m14 6-6 6 6 6",
  next: "m10 6 6 6-6 6",
  history: "M4 11a8 8 0 118 9M4 5v6h6M12 7v5l3 2",
  chart: "M4 20h16M7 16V9m5 7V4m5 12v-5",
  edit: "m4 20 4-1 12-12-3-3L5 16l-1 4z",
  close: "m6 6 12 12M6 18 18 6",
  compass: "M21 12a9 9 0 11-18 0 9 9 0 0118 0zM15.5 8.5l-2 5-5 2 2-5 5-2z"
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || ""}"/></svg>`;
