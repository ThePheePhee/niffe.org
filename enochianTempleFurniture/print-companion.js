export function showTally(multicolour, project='the multicolour 3MF') {
  const summary = multicolour ? 'The Hac Vita purge tally' : 'Optional Hac Vita tally';
  const process = multicolour
    ? 'Open ' + project + ' as a project and map its PLA slots to your AMS spools. Keep the supplied filament presets and placement. Studio lays the colour-change purge into a long shank and prints the engraved end against its side. Lift the finished tally from the plate in one piece. The A1 mini still runs its normal loading and nozzle-wiping sequence.'
    : 'This plate uses one filament. There are no colour changes to divert. Download the tally separately if you would like to print one.';
  const image = multicolour ? 'models/hac-vita-native-tower.webp' : 'models/enochian-flush-seal.webp';
  const alt = multicolour ? 'Sliced toolpaths of the purge shank joined to its engraved end' : 'The standalone engraved HOM and HV tally';
  return '<details class="disclosure tally-details"><summary>' + summary + '</summary>' +
    '<div class="tally-card"><a href="' + image + '" target="_blank" rel="noreferrer"><img loading="lazy" src="' + image + '" width="200" alt="' + alt + '"></a>' +
    '<div><p>The large letters read <strong>HOM</strong> from right to left, “liveth” in Dee’s First Key. The smaller Angelic initials <strong>H V</strong> stand for <em>Hac Vita</em>. Together they make a personal seal for the motto. <a href="https://esotericarchives.com/dee/tfr/tfr3.htm" target="_blank" rel="noreferrer">Read the First Key</a>.</p><p>' + process + '</p>' +
    (multicolour ? '' : '<p><a download href="models/enochian-flush-seal.stl">Standalone tally STL</a> · 44 × 24 × 8 mm</p>') +
    '<p><a href="models/motto-toolpaths.png" target="_blank" rel="noreferrer">Engraved letter detail</a> &middot; <a download href="models/motto-readability.json">Lettering measurements</a> &middot; <a href="studies/companion-print-checks.json" download>Catalogue slice checks</a></p></div></div></details>';
}
