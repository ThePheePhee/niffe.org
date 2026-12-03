import {showTally} from './print-companion.js';
import {renderMarkReader} from './mark-reader.js';

const variants = {
  punch: {
    name:'Punched archive', layer:'One filament',
    description:'Hold the plate to a light to read the punched characters. Tilt it toward a window to follow the shallow score of a cross, bar or enclosure.',
    rule:'A hole means 1 and an uncut position means 0. Read five bit positions in the character’s own orientation, followed by its registration punch. The large edge perforations sit outside the inscription.',
    printing:'A wide rectangular registration punch identifies a capital. Lowercase letters and digits use a square punch. A sideways letter turns its entire six-position group. Print flat, with the clipped corner at the upper left when viewed from the front.',
  },
  core: {
    name:'Ferrite register', layer:'Two AMS slots',
    description:'Copper diagonals on a teal board store each character. A second network of low traces carries the lines from the drawing, including the one crossing from G4 into H4.',
    rule:'Viewed in the character’s own orientation, a stroke rising to the right means 1 and a stroke falling to the right means 0. The terminal pad marks the end of each character.',
    printing:'A wide copper terminal identifies a capital. Lowercase letters and digits use a square terminal. The terminal turns with the group. Use the 3MF for two colours or the STL for a single-colour relief.',
  },
  strata: {
    name:'Signal terraces', layer:'One filament',
    description:'Each letter or digit becomes a sloping tower. Low ridges thread between the towers and make the crossed fields, circles and points legible from above.',
    rule:'The first two bits set one of four heights. The last three set the high edge of the roof to one of eight compass bearings. Read the roof with the clipped top edge facing north.',
    printing:'At the foot of each tower a small tongue points to the top of the original letter. Capitals have a longer tongue. Roof bearings always use the plate’s fixed compass. Print face-up in one colour.',
  },
};

const $=selector=>document.querySelector(selector);
const compass=['north','north-east','east','south-east','south','south-west','west','north-west'];
const query=new URLSearchParams(location.search);
const requestedEdition=query.get('edition');
let variant=Object.hasOwn(variants,requestedEdition)?requestedEdition:'punch';
let cellId='B5',activeToken=0,closeView=false,data,proof;
const mark={id:query.get('mark')||'a5-c5-saltire',whole:false,highlight:false,locate:false};

function tokenLabel(token){
  if(/[0-9]/.test(token.char))return 'Numeral '+token.char;
  const name=token.char===token.char.toLowerCase()?'Lowercase ':'Uppercase ';
  const turn=token.angle===-90?' · quarter-turn left':token.angle===90?' · quarter-turn right':'';
  return name+token.char+turn;
}

function tokenPlan(token){
  const [x,y]=token.locations[variant];
  const size=8;
  const box=[x-size/2,140-y-size/2,size,size].join(' ');
  return '<svg viewBox="'+box+'" aria-hidden="true"><image href="digital/'+variant+'-plan.svg" width="140" height="140"/></svg>';
}

function showDecoder(){
  const cell=data.cells.find(c=>c.id===cellId);
  const value=cell.codes[activeToken],token=cell.tokens[activeToken];
  $('#binary-tokens').innerHTML=cell.tokens.map((t,i)=>'<button type="button" data-token="'+i+'" aria-pressed="'+(i===activeToken)+'" aria-label="Character '+(i+1)+', '+tokenLabel(t)+'">'+tokenPlan(t)+'<span>'+t.char+'</span></button>').join('');
  const reading=cell.reading.split('/');
  let offset=0;
  $('#binary-reading').textContent=reading.map(tier=>{
    const chars=cell.tokens.slice(offset,offset+tier.length).map(t=>t.char).join('');
    offset+=tier.length;
    return chars;
  }).join(' / ');
  const explanation=variant==='strata'?'Height '+(Math.floor(value/8)+1)+' of 4, high edge '+compass[value%8]+'.':variant==='punch'?'Five data positions and a registration punch.':'Five diagonals and a terminal pad.';
  $('#binary-meaning').innerHTML='<b>'+token.char+'</b><span>→</span><code>'+value.toString(2).padStart(5,'0')+'</code><span>·</span><span>value '+value+'</span><small>'+tokenLabel(token)+'. '+explanation+'</small>';
}

function showDrawing(changes={},focus){
  Object.assign(mark,changes);
  renderMarkReader(data,variant,mark,showDrawing);
  if(focus)$(focus)?.focus({preventScroll:true});
}

function render(){
  const item=variants[variant],qa=proof[variant],part=data.variants[variant];
  const img='digital/'+variant+(closeView?'-detail':'')+'.webp';
  const qaText='Bambu Studio sliced '+qa.layers+' layers for the A1 mini with a 0.4 mm nozzle, 0.20 mm layers and supports off. The exported geometry contains '+qa.decoded_characters+' readable characters and '+qa.decoded_drawing_paths+' drawing paths. The toolpath check found all '+qa.drawing_in_gcode.resolved_devices+' drawing features in the slice.';
  const file='<a class="dark-btn" download href="digital/'+variant+'.stl">'+item.name+' STL</a>';
  const project='<a class="dark-btn" download href="digital/'+variant+'.3mf">Single-colour 3MF</a>';
  const ams=variant==='core'?'<a class="dark-btn" download href="digital/core-ams.3mf">Two-colour AMS 3MF</a>':'';
  const cellOptions=data.cells.map(c=>'<option'+(c.id===cellId?' selected':'')+'>'+c.id+'</option>').join('');
  $('#binary-panel').innerHTML='<div class="machine-grid"><div><figure class="machine-figure"><img src="'+img+'" alt="'+item.name+(closeView?' enlarged detail':' full-plate geometry render')+'"><figcaption><span>'+part.cells+' cells · '+data.drawing.features.length+' drawing features</span><button type="button" id="binary-zoom">'+(closeView?'View full plate':'Enlarge a detail')+'</button></figcaption></figure><div class="machine-downloads">'+ams+project+file+'</div>'+showTally(variant==='core')+'</div>'+
    '<div class="machine-text"><p class="sup">'+item.layer+' · 140 × 140 mm</p><h3>'+item.name+'</h3><p>'+item.description+'</p><a class="mark-jump" href="#mark-reader">Inspect a line in the manuscript and print plan</a>'+
    '<p>'+item.rule+'</p><div class="machine-key"><div><label for="binary-cell">Decode cell</label> <select id="binary-cell">'+cellOptions+'</select> <span id="binary-reading"></span></div><div id="binary-tokens"></div><div id="binary-meaning" aria-live="polite"></div></div>'+
    '<details class="disclosure"><summary>Encoding and print details</summary><p>The 21 letter values occupy 1–21, followed by digits 0–9 at 22–31. Each drawing feature has its own paths, stroke widths and cell addresses. At a crossing, the stroke keeps its route and the character module moves just far enough to read. The key keeps both positions and identifies the source characters touched or enclosed. The three roundels in B3 stay hollow. Their meaning remains open.</p>'+
    '<p>'+item.printing+'</p><p>'+qaText+'</p><p><a href="digital/encoding.json" download>Download the character and drawing key</a> · <a href="digital/print-checks.json" download>Download print checks</a></p>'+
    '<a href="https://www.john-dee.org/Tertius.pdf#page=7" target="_blank" rel="noreferrer">Compare Holden’s assembled table, PDF p. 7</a></details>'+
    '</div></div>';
  document.querySelectorAll('[data-binary]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.binary===variant)));
  $('#binary-cell').onchange=e=>{cellId=e.target.value;activeToken=0;showDecoder();};
  $('#binary-zoom').onclick=()=>{closeView=!closeView;render();$('#binary-zoom').focus({preventScroll:true});};
  $('#binary-tokens').onclick=e=>{
    const b=e.target.closest('[data-token]');if(!b)return;
    activeToken=Number(b.dataset.token);showDecoder();
    $('[data-token="'+activeToken+'"]').focus({preventScroll:true});
  };
  showDecoder();
  showDrawing();
}

export async function setupDigital(){
  const responses=await Promise.all(['encoding','print-checks'].map(file=>fetch('digital/'+file+'.json')));
  if(responses.some(r=>!r.ok))throw Error('Missing digital plate data');
  [data,proof]=await Promise.all(responses.map(r=>r.json()));
  if(!data.drawing.features.some(f=>f.id===mark.id))mark.id='a5-c5-saltire';
  $('.binary-controls').onclick=e=>{
    const button=e.target.closest('[data-binary]');if(!button)return;
    variant=button.dataset.binary;render();
  };
  render();
  if(location.hash==='#mark-reader')$('#mark-reader').scrollIntoView();
}
