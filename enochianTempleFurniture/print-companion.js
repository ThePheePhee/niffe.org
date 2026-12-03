export function showTally(multicolour, project='the multicolour 3MF') {
  const summary = multicolour ? 'AMS flushing · Holy Table tally' : 'Optional Holy Table tally';
  const process = multicolour
    ? 'Open ' + project + ' as a project. Bambu Studio sends some transition filament into the tally. The mix of your spools gives each tally its own bands. Leave the small prime tower enabled so Studio can restore nozzle pressure.'
    : 'This plate uses one filament. There are no colour changes to divert. Download the tally separately if you would like to print one.';
  return '<details class="disclosure tally-details"><summary>' + summary + '</summary>' +
    '<div class="tally-card"><img loading="lazy" src="models/enochian-flush-seal.webp" width="200" alt="Faceted tally with three Angelic letters and seven incised points">' +
    '<div><p>Three letters from the centre of the Holy Table sit above seven dots on this pocket-sized tally.</p><p>' + process + '</p>' +
    '<p><a download href="models/enochian-flush-seal.stl">Download the tally STL</a> · 44 × 24 × 8 mm</p><p><a href="studies/companion-print-checks.json" download>Download the catalogue slice checks</a></p></div></div></details>';
}
