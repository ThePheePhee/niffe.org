export function showTally(multicolour, project='the multicolour 3MF') {
  const summary = multicolour ? 'AMS flushing · Hac Vita tally' : 'Optional Hac Vita tally';
  const process = multicolour
    ? 'Open ' + project + ' as a project. Bambu Studio sends some transition filament into the tally. The mix of your spools gives each tally its own bands. Leave the small prime tower enabled so Studio can restore nozzle pressure.'
    : 'This plate uses one filament. There are no colour changes to divert. Download the tally separately if you would like to print one.';
  return '<details class="disclosure tally-details"><summary>' + summary + '</summary>' +
    '<div class="tally-card"><a href="models/enochian-flush-seal.webp" target="_blank" rel="noreferrer"><img loading="lazy" src="models/enochian-flush-seal.webp" width="200" alt="Enlarge the tally with HOM and the smaller HV initials engraved in Angelic script"></a>' +
    '<div><p>The large letters read <strong>HOM</strong> from right to left, “liveth” in Dee’s First Key. The smaller Angelic initials <strong>H V</strong> stand for <em>Hac Vita</em>. Together they make a personal seal for the motto. <a href="https://esotericarchives.com/dee/tfr/tfr3.htm" target="_blank" rel="noreferrer">Read the First Key</a>.</p><p>' + process + '</p>' +
    '<p><a download href="models/enochian-flush-seal.stl">Download the tally STL</a> · 44 × 24 × 8 mm</p><p><a href="models/motto-toolpaths.png" target="_blank" rel="noreferrer">View top layer</a> &middot; <a download href="models/motto-readability.json">Lettering measurements</a> &middot; <a href="studies/companion-print-checks.json" download>Catalogue slice checks</a></p></div></div></details>';
}
