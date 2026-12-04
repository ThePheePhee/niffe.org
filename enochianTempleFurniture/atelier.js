import {showTally} from './print-companion.js';
import {openModel} from './viewer.js';
import {setupDigital} from './digital.js';
import {inspectWax} from './wax-surface.js';

const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const getJSON = async path => { const response = await fetch(path); if (!response.ok) throw new Error(path); return response.json(); };
const stages = [['source','Source'],['cleanup','Cleanup'],['script','Enochian script'],['print','Print models']];
const stageNames = Object.fromEntries(stages);
const hermetic = 'https://hermetic.net/norton/seven';
let current='source', activeCell='A1', mode='engraved', audit=null, studies=[], checks=null, viewer=null, opening=0;
const requestedCell=new URLSearchParams(location.search).get('cell');
if(/^[A-H][1-5]$/.test(requestedCell??''))activeCell=requestedCell;
const link=(url,label)=>'<a href="'+escape(url)+'" target="_blank" rel="noreferrer">'+escape(label)+' ↗</a>';
const download=(url,label,primary=false)=>'<a class="'+(primary?'dark-btn':'outline')+'" download href="'+escape(url)+'">'+escape(label)+' ↓</a>';
const facts=pairs=>'<dl class="facts">'+pairs.map(([a,b])=>'<div><dt>'+escape(a)+'</dt><dd>'+escape(b)+'</dd></div>').join('')+'</dl>';
const figure=(caption,extra='')=>'<div class="figure-label"><span>'+escape(caption)+'</span>'+extra+'</div>';
const shell=(visual,detail)=>'<article class="work-grid"><div class="stage-art">'+visual+'</div><div class="stage-text">'+detail+'</div></article>';
function showSource(){
  const view='<div class="exhibit paper source-image"><img src="art/source.png" width="480" height="480" alt="Venus ensign witness, with five rows, eight columns, figures, letters and a saltire across the lower left"></div>'+figure('Venus · published manuscript detail',link(hermetic,'View witness'));
  return shell(view,'<p class="sup">The witness</p><h3>Reading the original</h3><p>The first of the seven Ensigns packs forty compartments into a square. Numbers stand beside letters, crosses interrupt the grid, and a single saltire runs through three cells at the lower left.</p>'+facts([['Diary entry','28 April 1582'],['Manuscript','Sloane MS 3188, f. 33r'],['Layout','8 columns × 5 rows']])+'<p>Norton credits Clay Holden and the John Dee Publication Project for this scan. Its editor had already removed age marks. The distinction between a lowercase <em>b</em> and a figure <em>6</em> matters throughout the reconstruction.</p>');
}
function showCleanup(){
  const view='<div class="exhibit paper"><div class="compare-stage"><img src="art/clean.svg" alt="Cleaned contours of the ensign"><div class="compare-mask"><img src="art/source-aligned.png" alt="Aligned source detail"></div><div class="compare-line" aria-hidden="true"><span>↔</span></div><input id="wipe" type="range" min="0" max="100" value="50" aria-label="Proportion of the original scan visible"></div><div class="compare-legend"><span>Original scan</span><span>Clean vector</span></div></div>'+figure('Slide to compare the registered drawings','<a download href="art/clean.svg">Clean SVG ↓</a>');
  return shell(view,'<p class="sup">The ink</p><h3>Cleaning the drawing</h3><p>Drag the divider over the cross in the first cell, then over the small loops of the repeated <em>b</em>s. Those enclosed spaces are easy to lose when a mark is smoothed or thickened.</p><p>The clean drawing traces the higher-resolution Holden edition. A light blur joins ragged ink pixels before the contours are traced. Small flecks fall away. Two local repairs complete the circle in E4 and the fine V in C3.</p>'+facts([['Registration','Same front and cell order'],['Output','Scalable vector contours']])+'<div class="source-links">'+link('https://www.john-dee.org/Tertius.pdf#page=7','Holden’s Liber Tertius')+'</div>');
}
function showScript(){
  const view='<div class="exhibit paper"><div class="cell-figure"><img src="art/angelic.svg" alt="Revised broad-pen Enochian drawing of the full Venus grid"><div id="hotcells" class="hotcells"></div></div></div>'+figure('Select a compartment to inspect its reading','<a href="art/angelic.svg" download>Drawing SVG ↓</a>')+'<a class="type-proof" href="art/lettering-specimen.svg" target="_blank" rel="noreferrer"><img src="art/lettering-specimen.svg" loading="lazy" alt="Enlarged calligraphic specimen comparing six cells"><span>Open the six-cell lettering proof ↗</span></a>';
  return shell(view,'<p class="sup">The hand</p><h3>Letter by letter</h3><p>Dee recorded this ensign in 1582 and the Angelical alphabet in 1583. In this edition every letter has its own pen path. Compare the width of the descending stroke, the point where it turns and the opening left inside the sign.</p><div class="cell-inspect"><label for="chosen-cell">Inspect cell</label><select id="chosen-cell" aria-label="Choose a cell"></select><div id="cell-detail" aria-live="polite"></div></div><details class="disclosure"><summary>Letter key and editorial choices</summary><div id="alphabet-key"></div></details><details class="disclosure"><summary>Manuscript and alphabet sources</summary><div id="script-links" class="source-links"></div></details>');
}
function paintCell(){
  if(!audit||current!=='script')return;
  const item=audit.cells.find(cell=>cell.id===activeCell)||audit.cells[0];
  activeCell=item.id;$('#chosen-cell').value=item.id;
  const col=item.id.charCodeAt(0)-65,row=Number(item.id.slice(1))-1,g=audit.grid;
  const vb=[g.x[col]-.45,g.y[row]-.45,g.x[col+1]-g.x[col]+.9,g.y[row+1]-g.y[row]+.9].join(' ');
  const crop=(file,label)=>'<figure><svg viewBox="'+vb+'" role="img" aria-label="'+label+' '+item.id+'"><image href="art/'+file+'" width="140" height="140"/></svg><figcaption>'+label+'</figcaption></figure>';
  $('#cell-detail').innerHTML='<div class="cell-crops">'+crop('clean.svg','Clean witness')+crop('angelic-first.svg','First drawing')+crop('angelic.svg','Revised hand')+'</div><p><strong>'+escape(item.reading)+'</strong> · '+escape(item.certainty)+'</p><p>'+escape(item.decision)+'</p>';
  $$('[data-cell]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.cell===item.id)));
}
function fillScript(){
  if(!audit||current!=='script')return;
  const grid=audit.grid??{};
  const xx=grid.x??[3,138,261,397,519,651,779,913,1047].map(n=>6+128*(n-3)/1044);
  const yy=grid.y??[1,210,421,623,827,1042].map(n=>6+128*(n-1)/1041);
  const size=grid.viewBox??[0,0,140,140];
  $('#hotcells').innerHTML=audit.cells.map(cell=>{
    const col=cell.id.charCodeAt(0)-65,row=Number(cell.id.slice(1))-1;
    const coords=[(xx[col]-size[0])/size[2],(yy[row]-size[1])/size[3],(xx[col+1]-xx[col])/size[2],(yy[row+1]-yy[row])/size[3]].map(x=>(x*100).toFixed(3)+'%');
    return '<button type="button" tabindex="-1" data-cell="'+cell.id+'" aria-label="Inspect '+cell.id+'" style="left:'+coords[0]+';top:'+coords[1]+';width:'+coords[2]+';height:'+coords[3]+'"></button>';
  }).join('');
  $('#chosen-cell').innerHTML=audit.cells.map(c=>'<option>'+escape(c.id)+'</option>').join('');
  $('.reading-shortcuts')?.remove();
  $('.cell-inspect').insertAdjacentHTML('afterend','<div class="reading-shortcuts">Compare readings <button data-read="C1">C1 · turned b</button><button data-read="A4">A4 · six or nine</button><button data-read="B3">B3 · open roundels</button></div>');
  $('#chosen-cell').onchange=e=>{activeCell=e.target.value;paintCell();};
  $('#hotcells').onclick=e=>{const cell=e.target.closest('[data-cell]');if(cell){activeCell=cell.dataset.cell;paintCell();}};
  $('#alphabet-key').innerHTML='<p>'+audit.alphabet.map(a=>'<strong>'+escape(a.roman)+'</strong> · '+escape(a.name)).join(' &nbsp; / &nbsp; ')+'</p><p>Cell addresses follow the displayed witness from A1 at the top left. Each glyph faces in its drawn direction. The Latin readings let you audit the modern substitutions.</p>';
  $('#script-links').innerHTML=(audit.sources??[]).filter(s=>s.url).slice(0,5).map(s=>link(s.url,s.title)).join('');
  paintCell();
}
function showPrint(){
  const etched=mode==='engraved';
  const view='<div class="exhibit studio"><img src="models/'+(etched?'engraved':'inlay')+'.webp" alt="'+(etched?'Engraved single-material':'Flush contrasting-colour')+' Venus print render"><button class="interact" id="orbit">↻ &nbsp; Rotate actual model</button></div><div id="viewer-tools" class="viewer-tools" hidden><span>Drag or use arrow keys.</span><button data-view="front">Face</button><button data-view="reset">Reset</button><button data-view="out" aria-label="Zoom out">−</button><button data-view="in" aria-label="Zoom in">+</button></div>'+figure(etched?'Single-material recessed face':'Two-material, level face','<span>Model render</span>');
  return shell(view,'<p class="sup">The object</p><h3>At the print bench</h3><div class="variant-pick"><button data-mode="engraved" aria-pressed="'+etched+'">Engraved</button><button data-mode="inlay" aria-pressed="'+(!etched)+'">Flush colour</button></div><p>'+(etched?'A flat back supports a deep, shadowed inscription. The stroke geometry opens onto the face, so the plate prints flat on its back with supports off.':'The letters and the carrier meet at one level. A second filament fills the lettering and rules. The A1 mini project assigns the two materials to separate AMS lite slots.')+'</p>'+facts([['Plate size','140 × 140 × 4.8 mm'],[etched?'Cut depth':'Colour depth',etched?'1.6 mm':'0.8 mm'],[etched?'Solid floor':'Colour interface',etched?'3.2 mm':'Top surfaces flush']])+'<div class="download-row">'+(etched?download('models/venus-engraved.3mf','Engraved 3MF',true)+download('models/venus-engraved.stl','Engraved STL'):download('models/venus-colour.3mf','Two-colour 3MF',true))+'</div>'+showTally(!etched)+'<details class="disclosure"><summary>Print setup and verification</summary><div id="print-details"></div></details>');
}
function fillPrint(){
  if(current!=='print')return;
  $('#print-details').innerHTML='<p>Import at 100% in millimetres with the broad back on the bed. Start with a 0.4 mm nozzle and 0.20 mm layers. Scaling the plate down also narrows every pen stroke.</p><p>The colour project includes the A1 mini preset. Map the two project colours to loaded AMS lite spools when sending the print. Filament selection is automatic. As an alternative to the 3MF, select both STLs in your slicer and import them together as parts of one object, keeping their shared origin.</p><div class="source-links"><a download href="models/venus-carrier.stl">Carrier STL ↓</a><a download href="models/venus-inlay.stl">Lettering STL ↓</a><a href="models/print-checks.json" target="_blank" rel="noreferrer">Geometry check log ↗</a></div><p id="qa-detail"></p><p>Physical surface finish and legibility still need a proof print.</p>';
  if(checks&&$('#qa-detail'))$('#qa-detail').textContent=checks.siteSummary??'The geometry log records stroke measurements, dimensions, edge checks and the extruded toolpaths. The exported meshes passed the closed-edge and winding checks.';
  const engraved=mode==='engraved';
  const toolpath=checks?.toolpaths?.[engraved?'engraved':'flush_colour'];
  if(toolpath){
    const image='models/'+(engraved?'engraved':'colour')+'-toolpaths.webp';
    const extra=engraved?'':(' All '+toolpath.ink_islands_total+' distinct artwork regions receive a contrasting extrusion on the top layer.');
    $('#qa-detail').insertAdjacentHTML('afterend','<p>This detail shows the plate’s inscription in the '+escape(toolpath.printer)+' slice. The plate occupies '+toolpath.layers+' layers.'+extra+'</p><a href="'+image+'" target="_blank" rel="noreferrer" class="proof-thumb"><img loading="lazy" src="'+image+'" alt="Enlarge the slicer’s top-layer extrusion paths"></a><p>Top layer drawn from the generated G-code.</p>');
  }
  const section='<figure class="cutaway"><figcaption>Cross-section through a stroke <small>schematic</small></figcaption><svg viewBox="0 0 380 76" role="img" aria-label="'+(engraved?'Cut depth 1.6 millimetres, floor 3.2 millimetres.':'Colour region 0.8 millimetres, total thickness 4.8 millimetres.')+'"><path fill="#6c4640" d="M8 13h97v'+(engraved?'16':'8')+'h42v-'+(engraved?'16':'8')+'h85v48H8z"/>'+(engraved?'':'<path fill="#d2aa62" d="M105 13h42v8h-42z"/>')+'<path d="M125 '+(engraved?'28':'17')+'h41l18 -20h52 M230 60h10" stroke="#9b7957" fill="none" stroke-width="1.3"/><text x="250" y="17">'+(engraved?'1.6 mm cut':'0.8 mm colour')+'</text><text x="250" y="62">4.8 mm plate</text></svg></figure>';
  $('.cutaway')?.remove();$('.stage-art').insertAdjacentHTML('beforeend',section);
}
function resetViewer(){opening++;viewer?.destroy();viewer=null;}
function renderStage(){
  resetViewer();
  const index=stages.findIndex(([id])=>current===id);
  $$('[data-stage]').forEach(a=>{if(a.dataset.stage===current)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');});
  $('#stage-host').innerHTML=({source:showSource,cleanup:showCleanup,script:showScript,print:showPrint})[current]()+
    '<div class="stage-foot"><span>'+(index?'<a href="#'+stages[index-1][0]+'">← '+stages[index-1][1]+'</a>':'')+'</span><a href="#'+(index<3?stages[index+1][0]:'studies')+'">'+(index<3?'Next · '+stages[index+1][1]:'Explore material studies')+' →</a></div>';
  if(current==='cleanup')$('#wipe').oninput=e=>$('.compare-stage').style.setProperty('--cut',e.target.value+'%');
  if(current==='script')fillScript();
  if(current==='print')fillPrint();
}
async function startViewer(button){
  const local=++opening;button.disabled=true;button.textContent='Loading mesh…';
  const box=button.parentElement,canvas=document.createElement('canvas');
  canvas.setAttribute('aria-label','Interactive 3D plate. Use the arrow keys to rotate.');canvas.tabIndex=0;box.insertBefore(canvas,button);
  try {
    const instance=await openModel(canvas,mode);
    if(local!==opening){instance.destroy();return;}
    viewer=instance;box.querySelector('img').hidden=true;button.hidden=true;$('#viewer-tools').hidden=false;canvas.focus({preventScroll:true});
  } catch {
    canvas.remove();if(local!==opening)return;
    button.textContent='3D unavailable · view render';button.disabled=true;
  }
}
function go(hash,scroll=true){
  const id=hash.replace(/^#/,'');
  if(id==='tally'){
    current='print';mode='inlay';renderStage();
    const tally=$('#stage-host .tally-details');
    tally.open=true;if(scroll)tally.scrollIntoView();
    return;
  }
  if(stageNames[id]||id==='process'){
    if(stageNames[id])current=id;else current='source';
    renderStage();if(scroll)$('#process').scrollIntoView();
  }else if(id==='studies'&&scroll)$('#studies').scrollIntoView();
  else if(id==='digital'&&scroll)$('#digital').scrollIntoView();
  else if(id.startsWith('study-')&&studies.length){if(scroll)$('#studies').scrollIntoView();showStudy(id.slice(6));}
  else if(id==='top'&&scroll)window.scrollTo({top:0,behavior:'smooth'});
}
window.addEventListener('hashchange',()=>go(location.hash));
document.addEventListener('click',e=>{
  const target=e.target.closest('button,a');if(!target)return;
  if(target.dataset.read){activeCell=target.dataset.read;paintCell();return;}
  if(target.dataset.study){showStudy(target.dataset.study);return;}
  if(target.dataset.mode){mode=target.dataset.mode;renderStage();return;}
  if(target.id==='orbit'){startViewer(target);return;}
  if(target.dataset.view){viewer?.action(target.dataset.view);return;}
  if(target.hasAttribute('data-close')){target.closest('dialog').close();return;}
  const href=target.getAttribute('href');
  if(href?.startsWith('#')&&href===location.hash){e.preventDefault();go(href);}
});

function renderStudies(){
  const shelf=studies.filter((study,index)=>!study.family||studies.findIndex(item=>item.family===study.family)===index);
  $('#study-cards').innerHTML=shelf.map(s=>'<button class="study-card" type="button" data-study="'+escape(s.id)+'"><span class="study-media"><img loading="lazy" src="'+escape(s.image)+'" alt="'+escape(s.title)+' concept rendering"></span><h3>'+escape(s.title)+'<span aria-hidden="true">↗</span></h3><p>'+escape(s.short)+'</p></button>').join('');
}
async function showWaxEstimate(element, proofPath){
  element.dataset.proof=proofPath;
  element.textContent='';
  try{
    const response=await fetch(proofPath);
    if(!response.ok)return;
    const proof=await response.json();
    if(element.dataset.proof!==proofPath||!Number.isFinite(proof.estimated_duration_seconds)||!Number.isInteger(proof.automatic_changes))return;
    const minutes=Math.round(proof.estimated_duration_seconds/60);
    element.textContent='A1 mini estimate · '+Math.floor(minutes/60)+' h '+String(minutes%60).padStart(2,'0')+' min · '+proof.automatic_changes+' automatic AMS changes';
  }catch{
    // The project download is still available if the separate slice report cannot load.
  }
}
function showStudy(id,initialView='Face'){
  let edition=id.endsWith('-flush')?'flush':'engraved';
  if(edition==='flush')id=id.slice(0,-6);
  const s=studies.find(item=>item.id===id);if(!s)return;
  const prose=value=>Array.isArray(value)?value.map(x=>'<p>'+escape(x)+'</p>').join(''):'<p>'+escape(value)+'</p>';
  const shots=s.images??[];
  const first=shots.find(shot=>shot.image===s.image)??{image:s.image,label:'Main view',caption:''};
  const moving=s.id==='register';
  const wax=s.family==='wax';
  const title='<h2 id="study-dialog-title">'+escape(s.title)+'</h2>';
  const editions=wax?'<div class="wax-selectors"><fieldset><legend>Wax script</legend><div class="wax-editions">'+studies.filter(item=>item.family==='wax').map(item=>'<button type="button" data-wax-script="'+escape(item.id)+'" aria-pressed="'+(item===s)+'">'+escape(item.waxScript)+'</button>').join('')+'</div></fieldset><fieldset><legend>Metal finish</legend><div class="wax-editions">'+Object.entries(s.editions).map(([key,item])=>'<button data-edition="'+key+'" type="button" aria-pressed="'+(key===edition)+'">'+escape(item.label)+'</button>').join('')+'</div></fieldset></div>':'';
  const travelButton=moving?'<button type="button" data-travel-view aria-pressed="false">Try the sliding key</button>':'';
  const lightButton=wax?'<button type="button" data-light-view aria-pressed="false">Move the light</button>':'';
  const gallery=shots.length?'<div class="study-views">'+shots.map((shot,i)=>'<button type="button" data-shot="'+i+'" aria-pressed="'+String(shot===first)+'">'+escape(shot.label)+'</button>').join('')+travelButton+lightButton+'</div><div class="shot-caption" role="status">'+escape(first.caption)+'</div>':'';
  const surface=wax?'<div class="wax-light" hidden><canvas width="648" height="480" aria-label="Simulated raking light across the actual wax and gold surfaces"></canvas><div class="travel-control"><label for="wax-azimuth">Light direction</label><output for="wax-azimuth">Loading surface…</output><input id="wax-azimuth" type="range" min="0" max="360" step="3" value="225"></div></div>':'';
  const coreComparison=shots.some(shot=>shot.compareFace)?'<div class="core-compare" hidden><div class="core-images"><img class="covered-face" alt="Finished casting with the wax visible"><img class="bare-core" alt="Gold surfaces and exposed lettering with the wax body hidden"><span aria-hidden="true"></span></div><div class="travel-control"><label for="core-reveal">Show the gold surfaces</label><output for="core-reveal">100%</output><input type="range" id="core-reveal" min="0" max="100" value="100"></div></div>':'';
  const printProject=wax?'<section class="wax-project" aria-label="Selected print project"><div><strong class="edition-description"></strong><div class="project-spools"><span><i class="spool gold"></i>1 · Gold</span><span><i class="spool wine"></i>2 · Oxblood</span><span class="ink-slot" hidden><i class="spool ink"></i>3 · Carbon black</span></div><small class="wax-estimate"></small></div><a download class="dark-btn" id="wax-download"></a></section>':'';
  const travel=moving?'<div class="travel" id="travel" hidden><div class="slide-bed" role="img" aria-label="Copper Enochian leaf uncovering the corresponding Roman reading on the fixed jade panel"><img src="studies/register-plan-frame.webp" alt=""><img id="moving-leaf" src="studies/register-plan-leaf.webp" alt=""><img src="studies/register-plan-rails.webp" alt=""></div><div class="travel-control"><label for="leaf-travel">Slide the Enochian leaf</label><output for="leaf-travel" id="travel-value"></output><input id="leaf-travel" type="range" min="0" max="142" value="0" step="1"><div class="study-drill"><button type="button" id="reveal-column">Reveal one column</button><button type="button" id="cover-key">Cover the Roman key</button></div></div></div>':'';
  const galleryImage=wax&&edition==='flush'?first.flushImage:s.image;
  $('#study-body').innerHTML=(wax?title+editions:'')+'<img src="'+escape(galleryImage)+'" alt="'+escape(s.title)+' design study">'+travel+surface+coreComparison+gallery+(wax?'':title)+printProject+prose(s.description)+'<h3>Construction</h3>'+prose(s.process)+(s.id==='rubbing'?'':showTally(wax||s.id==='strata'||s.id==='register',moving?'the two-colour fit coupon':'the multicolour 3MF'))+'<div class="download-row">'+(s.downloads??[]).map((f,i)=>download(f.href,f.label,!i)).join('')+(wax?'<a id="wax-check" class="outline" download>Download slice checks</a>':'')+'</div>';
  const views=$('.study-views');
  const comparison=$('.core-compare');
  if(comparison){
    const input=$('#core-reveal');
    input.oninput=()=>{
      comparison.style.setProperty('--uncovered',input.value+'%');
      $('.core-images span',comparison).hidden=input.value==='0'||input.value==='100';
      $('output',comparison).textContent=input.value+'%';
      input.setAttribute('aria-valuetext',input.value+' percent of the image showing the gold surfaces');
    };
    input.oninput();
  }
  if(moving){
    const position=$('#leaf-travel');
    const stops=audit?audit.grid.x.slice(1).map(x=>Math.ceil(x)):[23,38,55,70,86,102,118,134];
    const draw=()=>{
      const offset=Number(position.value);
      const columns=stops.filter(x=>x<=offset).length;
      $('#moving-leaf').style.transform='translateX('+(100*offset/162)+'%)';
      $('#travel-value').textContent=position.value+' mm';
      position.setAttribute('aria-valuetext',offset+' millimetres, '+columns+' of eight Roman columns revealed');
      $('#reveal-column').disabled=columns===8;$('#cover-key').disabled=offset===0;
    };
    position.oninput=draw;draw();
    $('#reveal-column').onclick=()=>{position.value=stops.find(x=>x>Number(position.value))??142;draw();};
    $('#cover-key').onclick=()=>{position.value=0;draw();};
  }
  if(views)views.onclick=e=>{const b=e.target.closest('button');if(!b)return;
    const sliding=b.hasAttribute('data-travel-view');
    const lighting=b.hasAttribute('data-light-view');
    const selectedShot=shots[Number(b.dataset.shot)];
    if(comparison)comparison.hidden=!selectedShot?.compareFace;
    if(moving){$('#travel').hidden=!sliding;$('#study-body>img').hidden=sliding;}
    if(wax){$('.wax-light').hidden=!lighting;$('#study-body>img').hidden=lighting||Boolean(selectedShot?.compareFace);}
    if(lighting){$('.shot-caption').textContent='Move the light around the lip of the wax. Switch metal finishes to compare the same patch of gold.';inspectWax($('.wax-light'),s.editions[edition].surface??edition);}
    else if(sliding){$('.shot-caption').textContent='Read the Enochian face first. Pull right to check the same columns in Roman, then cover the key to try again.';}
    else{
      const shot=selectedShot;
      const alternate=wax&&edition==='flush'&&shot.flushImage;
      const caption=alternate?shot.flushCaption:shot.caption;
      $('#study-body>img').src=alternate?shot.flushImage:shot.image;
      $('#study-body>img').alt=caption;$('.shot-caption').textContent=caption;
      if(shot.compareFace){
        $('.covered-face',comparison).src=alternate?first.flushImage:first.image;
        $('.bare-core',comparison).src=alternate?shot.flushImage:shot.image;
      }
    }
    $$('button',views).forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
  };
  if(wax){
    const route=()=>s.id+(edition==='flush'?'-flush':'');
    const updateAddress=()=>history.replaceState(null,'','#study-'+route());
    const choose=key=>{
      edition=key;
      const chosen=s.editions[key];
      $$('[data-edition]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.edition===key)));
      $('.edition-description').textContent=chosen.detail;
      $('.ink-slot').hidden=key!=='flush';
      showWaxEstimate($('.wax-estimate'),chosen.check);
      $('#wax-download').href=chosen.project;
      $('#wax-download').download=chosen.filename??chosen.project.split('/').pop();
      $('#wax-download').textContent=chosen.download;
      $('#wax-check').href=chosen.check;
      views.querySelector('[aria-pressed="true"]').click();
    };
    $('.wax-selectors').onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      if(button.hasAttribute('data-edition')){choose(button.dataset.edition);updateAddress();return;}
      if(button.dataset.waxScript!==s.id){
        const activeView=views.querySelector('[aria-pressed="true"]').textContent;
        const next=button.dataset.waxScript+(edition==='flush'?'-flush':'');
        showStudy(next,activeView);
        history.replaceState(null,'','#study-'+next);
        $('[data-wax-script][aria-pressed="true"]').focus({preventScroll:true});
      }
    };
    choose(edition);
    if(initialView!=='Face')Array.from(views.querySelectorAll('button')).find(button=>button.textContent===initialView)?.click();
  }
  if(moving)views.querySelector('[data-travel-view]').click();
  if(!$('#study-dialog').open)$('#study-dialog').showModal();$('#study-dialog').scrollTop=0;
}
for(const dlg of $$('dialog'))dlg.addEventListener('click',event=>{if(event.target===dlg){const b=dlg.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dlg.close();}});
renderStage();if(location.hash)go(location.hash,true);
getJSON('art/audit.json').then(v=>{audit=v;fillScript();});
getJSON('models/print-checks.json').then(v=>{checks=v;fillPrint();});
getJSON('studies/catalog.json').then(v=>{studies=Array.isArray(v)?v:v.studies;renderStudies();if(location.hash.startsWith('#study-'))go(location.hash);}).catch(()=>{$('#study-cards').innerHTML='<p class="load-error">The material catalogue could not be loaded. Reload to try again.</p>';});
setupDigital().catch(()=>{$('#binary-panel').textContent='The digital plates could not be loaded. Reload to try again.';});
