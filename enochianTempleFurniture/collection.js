import { mountSpecimen } from './specimen.js';
import { buildCatalog, furnitureNames, getObject, objectRoute, selectObjectNav, showObject } from './temple.js';

const plates=[
  ['venus','Venus','Venus'],['sun','Sun','Sun · Sol'],['mars','Mars','Mars'],
  ['jupiter','Jupiter','Jupiter'],['mercury','Mercury','Mercury'],
  ['saturn','Saturn','Saturn'],['moon','Moon','Moon · Luna']
];
const stages={source:'Source',roman:'Roman',enochian:'Enochian',compare:'Compare'};
const hasSpecimen=edition=>['table','fair','previous'].includes(edition);
const reviewed=new Set(['moon','mars','mercury']);
const hasEarlier=id=>id==='venus'||reviewed.has(id);
const studies={
  venus:[
    {href:'venus.html#studies',title:'Material studies',detail:'Wax, gold, sliding layers and light.',image:'studies/roman-wax-flush.webp'},
    {href:'venus.html#digital',title:'Digital studies',detail:'Three encodings of the letters and free marks.',image:'digital/core.webp'},
    {href:'venus.html#print',title:'Print files',detail:'Inspect the models and download the A1 mini files.',image:'models/inlay.webp'}
  ]
};
const names={A:'Un',B:'Pa',C:'Veh',D:'Gal',E:'Graph',F:'Or',G:'Ged',H:'Na',I:'Gon',J:'Gon',K:'Veh',L:'Ur',M:'Tal',N:'Drux',O:'Med',P:'Mals',Q:'Ger',R:'Don',S:'Fam',T:'Gisg',U:'Van',V:'Van',W:'Van',X:'Pal',Y:'Gon',Z:'Ceph'};
const ordinal=['First','Second','Third','Fourth','Fifth','Sixth','Seventh'];
const pageNumbers=[7,7,8,8,11,11,12];
const labelById=Object.fromEntries(plates.map(p=>[p[0],p[1]]));
const get=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const metaCache=new Map(),tinted=new Map();
let selected='venus',stage='compare',hand='fair',sequence=0,highlight=false;
let section='collection',objectId='';
const setSpecimen=mountSpecimen(get('pen-specimen'));

const venus={
  source:'art/source.png',clean:'art/clean.svg',enochian:'art/angelic.svg',
  note:'Eight columns and five rows hold letters, figures and free marks. Follow the large saltire at the lower left or the ruled and divided circles on the right. The lowercase b and the numeral 6 appear side by side.',
  uncertainties:['A g-like form with an upward tail is read as b in this edition, following the description in Dee’s account. The workshop records the cell-by-cell decisions.'],
  key:['A','B','F','G','L','M','O','Q','R','T']
};
function url(id,view,edition=hand){
  if(edition==='first'&&!hasEarlier(id))edition='manuscript';
  return '#'+id+(view==='compare'&&edition==='fair'?'':'-'+view+'-'+edition);
}
function files(id,data){
  const folder='planets/'+id+'/';
  const original=id==='venus'?venus:{source:folder+data.source,clean:folder+'clean.svg',enochian:folder+'enochian.svg'};
  if(hasSpecimen(hand)){
    const suffix=hand==='previous'?'-previous':'';
    const angelic=hand==='table'?'enochian-table.svg':'enochian-fair'+suffix+'.svg';
    return {source:original.source,roman:folder+'roman-fair'+suffix+'.svg',enochian:folder+angelic,
      reading:folder+'fair-reading'+suffix+'.json'};
  }
  return {source:original.source,roman:original.clean,
    enochian:hand==='first'&&id==='venus'?'art/angelic-first.svg':
      hand==='manuscript'&&reviewed.has(id)?folder+'enochian-reviewed.svg':original.enochian};
}
function metadata(id,edition=hand){
  if(id==='venus')return Promise.resolve(venus);
  const file='planets/'+id+'/'+(edition!=='first'&&reviewed.has(id)?'reading-reviewed.json':'reading.json');
  if(!metaCache.has(file))metaCache.set(file,fetch(file).then(r=>{
    if(!r.ok)throw Error('Reading unavailable');return r.json();
  }).catch(e=>{metaCache.delete(file);throw e;}));
  return metaCache.get(file);
}
async function markedDrawing(file){
  if(!tinted.has(file))tinted.set(file,fetch(file).then(async response=>{
    if(!response.ok)throw Error('Drawing unavailable');
    const xml=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
    const paths=xml.querySelectorAll('path[data-form],path[data-roman],path[data-group="letter"]');
    paths.forEach(p=>{
      if(p.getAttribute('data-group')==='letter')p.setAttribute('stroke','#733489');
      else if(p.hasAttribute('data-roman')||/^[A-Za-z]/.test(p.getAttribute('data-form')||''))p.setAttribute('fill','#733489');
    });
    return URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(xml)],{type:'image/svg+xml'}));
  }).catch(e=>{tinted.delete(file);throw e;}));
  return tinted.get(file);
}
function figLabel(view){
  if(view==='source')return 'Source drawing';
  if(hand==='table')return view==='roman'?'Roman fair hand':'Enochian · Holy Table hand';
  if(hand==='fair')return stages[view]+' fair hand';
  if(hand==='previous')return stages[view]+' · earlier fair hand';
  if(view==='roman')return 'Roman · cleaned tracing';
  return hand==='first'?'Enochian · first proof':'Enochian · manuscript hand';
}
function figure(view,file){
  const label=figLabel(view);
  const mark=view==='enochian'?'<label class="mark-choice"><input type="checkbox" id="highlight" '+(highlight?'checked':'')+'>Highlight letters</label>':'';
  return '<figure class="plate"><figcaption><h3>'+label+'</h3><div class="fig-tools">'+mark+
    '<button type="button" data-enlarge="'+view+'" aria-label="Enlarge '+label+'">Enlarge</button></div></figcaption>'+
    '<div class="field"><img id="drawing-'+view+'" src="'+esc(file)+'" alt="'+esc(labelById[selected]+' · '+label)+'"></div></figure>';
}
async function colourDrawing(){
  const id=selected, current=sequence, check=get('highlight'), target=get('drawing-enochian');
  if(!check||!target)return;
  const file=files(id,await metadata(id)).enochian;
  try{
    const src=highlight?await markedDrawing(file):file;
    if(current===sequence&&get('highlight')?.checked===src.startsWith('blob:'))target.src=src;
  }catch{if(current===sequence){highlight=false;check.checked=false;target.src=file;}}
}
function links(data,assets,index){
  const pdf='https://www.john-dee.org/Tertius.pdf#page='+pageNumbers[index];
  const link=(href,text)=>'<a href="'+esc(href)+'" target="_blank" rel="noreferrer">'+esc(text)+'</a>';
  get('resources').innerHTML='<p class="citation">Drawings courtesy of Clay Holden and the John Dee Publication Project. '+
    link('https://hermetic.net/norton/seven','Norton’s seven ensigns')+' · '+link(pdf,'Holden’s plate')+
    (hand==='table'?' · '+link('https://www.esotericarchives.com/dee/holytab.htm','Holy Table lettering and readings'):'')+
    (data.diaryTextUrl?' · '+link(data.diaryTextUrl,'Diary passage'):'')+'</p>'+
    '<div class="resources-list"><a download="'+selected+'-roman-'+(hand==='table'?'fair':hand)+'.svg" href="'+esc(assets.roman)+'">Roman SVG</a><a download="'+selected+'-enochian-'+hand+'.svg" href="'+esc(assets.enochian)+'">Enochian SVG</a></div>'+
    '<div class="resources-list"><a download href="'+(assets.reading||(selected==='venus'?'art/audit.json':'planets/'+selected+'/'+(reviewed.has(selected)&&hand!=='first'?'reading-reviewed.json':'reading.json')))+'">Reading inventory</a></div>';
}
function planetStudies(){
  const entries=studies[selected],section=get('planet-studies');
  section.hidden=!entries;
  get('studies-jump').hidden=!entries;
  if(entries){get('studies-jump').href='#'+selected+'-studies';get('studies-jump').textContent='Browse '+labelById[selected]+' studies';}
  section.innerHTML=entries?'<h3>'+labelById[selected]+' studies</h3><div class="study-links">'+entries.map(item=>
    '<a href="'+item.href+'"><img loading="lazy" src="'+item.image+'" alt=""><span><strong>'+item.title+'</strong><small>'+item.detail+'</small></span></a>').join('')+
    '</div><p><a href="venus.html#script">Open the letter-by-letter Venus workbench</a></p>':'';
}
function renderReading(data){
  const uncertain=data.uncertainties||[];
  const human=x=>typeof x==='string'?x:(x.note||x.description||x.text||'');
  const chars=data.key||[...new Set((data.letters||[]).map(g=>g.letter.toUpperCase()))].sort();
  const sourceNote=uncertain.length?'<details><summary>Reading uncertainties ('+uncertain.length+')</summary><ul>'+uncertain.map(x=>'<li>'+esc(human(x))+'</li>').join('')+'</ul></details>':'';
  const technique=hand==='table'?'The engraved Holy Table supplies the letter shapes. Three signs needed for the ensigns are absent from its inscriptions. Veh (C), Na (H) and Ger (Q) follow Dee’s named alphabet, drawn with the same pen shapes as the table letters. On Saturn, the point on Gon distinguishes y from i. The numerals, grid, crosses and free marks follow the fair copy. <a href="#table">Inspect the tabletop lettering</a>':
    hand==='previous'?'The earlier fair hand preserves the first set of penned outlines for both scripts and the numerals.':
    hand==='fair'?'The Roman letters use an italic book hand. The Enochian letters follow the turns and proportions of Dee’s named signs. Repeated b, B, q, Pa and Ger have alternate pen strokes. Both plates use the same numeral drawings. Crosses, rules, dots and unresolved marks follow the source ink.':
    hand==='first'?'This is the earlier lettering proof. Its readings and letter shapes are preserved here.':'The Roman plate follows the cleaned ink contours. The Enochian plate redraws the identified letters in a manuscript hand.';
  const letterName=ch=>hand==='table'&&ch.toUpperCase()==='Y'?'Gon with a prick':names[ch];
  get('uncertainties').innerHTML=sourceNote+'<details><summary>Letter key and method</summary><p>'+chars.map(ch=>'<b>'+esc(ch)+'</b> · '+esc(letterName(ch))).join(' &nbsp; / &nbsp; ')+'</p><p>'+technique+'</p>'+
    '<p>The 1582 drawings precede Dee’s written record of the Angelic alphabet in 1583. This edition transliterates identifiable Roman letters in place. Numerals, ruling and signs retain their drawn positions. <a href="https://esotericarchives.com/dee/enoch2.gif" rel="noreferrer" target="_blank">Named alphabet</a></p></details>';
}
function renderIndex(){
  const shelf=get('planet-index');
  shelf.innerHTML=plates.map(([id,name])=>'<a href="'+url(id,stage)+'" '+(id===selected?'aria-current="page"':'')+'>'+
    '<img src="'+(id==='venus'?'art/clean.svg':'planets/'+id+'/clean.svg')+'" alt="">'+name+'</a>').join('');
  if(section==='planet'&&shelf.scrollWidth>shelf.clientWidth){
    const active=shelf.querySelector('[aria-current]').getBoundingClientRect();
    shelf.scrollLeft+=active.left-shelf.getBoundingClientRect().left-(shelf.clientWidth-active.width)/2;
  }
  get('stage-nav').innerHTML=Object.entries(stages).map(([key,label])=>'<a href="'+url(selected,key)+'" '+(key===stage?'aria-current="page"':'')+'>'+label+'</a>').join('');
  get('hand-picker').hidden=stage==='source';
  get('hand-picker').querySelectorAll('input').forEach(radio=>{
    radio.checked=radio.value===hand;
    radio.parentElement.hidden=radio.value==='first'&&!hasEarlier(selected);
  });
}
async function render(){
  const anchor=location.hash.slice(1);
  const previousSection=section,previousObject=objectId,previousPlanet=selected;
  const object=objectRoute(anchor);
  const studyTarget=anchor.endsWith('-studies')&&studies[anchor.split('-')[0]];
  const request=++sequence,match=(studyTarget?anchor.split('-')[0]:anchor).match(/^([a-z]+)(?:-(source|clean|roman|enochian|compare)(?:-(table|fair|previous|manuscript|first))?)?$/);
  section=object?'object':match&&labelById[match[1]]?'planet':'collection';
  objectId=object?.id||'';
  document.body.dataset.section=section;
  get('catalog').hidden=section!=='collection';
  get('atlas-layout').hidden=section==='collection';
  get('reader').hidden=section!=='planet';
  get('object-reader').hidden=section!=='object';
  get('ensign-downloads').hidden=section!=='planet';
  get('furniture-downloads').hidden=section==='planet';
  selectObjectNav(objectId);
  if(section!=='planet'){
    setSpecimen(null);
    get('planet-index').innerHTML=plates.map(([id,name])=>'<a href="'+url(id,'compare','table')+'"><img src="'+(id==='venus'?'art/clean.svg':'planets/'+id+'/clean.svg')+'" alt="">'+name+'</a>').join('');
    if(previousSection!==section||previousObject!==objectId)window.scrollTo(0,0);
    if(!object)return;
    const reader=get('object-reader');reader.setAttribute('aria-busy','true');
    get('object-title').textContent=furnitureNames[objectId];
    get('object-summary').textContent='';
    get('object-enlarge').disabled=true;
    try{
      const data=await getObject(object.id);
      if(request!==sequence)return;
      showObject(object.id,data,object.view);
      get('object-enlarge').disabled=false;
    }catch{
      if(request!==sequence)return;
      get('object-summary').textContent='The object record could not load. Reload the page to try again.';
      get('object-drawing').removeAttribute('src');
      ['object-type','object-views','object-caption','object-notes','object-sources','object-downloads','related-objects'].forEach(id=>get(id).replaceChildren());
    }finally{if(request===sequence)reader.setAttribute('aria-busy','false');}
    return;
  }
  selected=match&&labelById[match[1]]?match[1]:'venus';
  if(previousSection!==section||previousPlanet!==selected)window.scrollTo(0,0);
  const route=match&&labelById[match[1]]?match:[];
  stage=route[2]==='clean'?'roman':route[2]||'compare';
  hand=route[3]||(['clean','enochian'].includes(route[2])?'manuscript':'fair');
  if(hand==='first'&&!hasEarlier(selected))hand='manuscript';
  const index=plates.findIndex(p=>p[0]===selected);
  renderIndex();planetStudies();
  if(stage==='source'||!hasSpecimen(hand))setSpecimen(null);
  get('plate-number').textContent=ordinal[index]+' ensign';get('planet-name').textContent=plates[index][2];
  get('plates').setAttribute('aria-busy','true');
  try{
    const data=await metadata(selected);
    if(request!==sequence)return;
    const assets=files(selected,data),views=stage==='compare'?['roman','enochian']:[stage];
    get('plates').classList.toggle('single',views.length===1);
    get('plates').innerHTML=views.map(view=>figure(view,assets[view])).join('');
    if(stage!=='source'&&hasSpecimen(hand))setSpecimen({...assets,planet:selected});
    get('reading').textContent=data.note;
    renderReading(data);links(data,assets,index);
    if(get('highlight')){
      get('highlight').onchange=e=>{highlight=e.target.checked;colourDrawing();};
      if(highlight)await colourDrawing();
    }
  }catch{
    if(request!==sequence)return;
    setSpecimen(null);
    get('plates').innerHTML='<p class="file-issue">The drawings could not load. Reload this page to try again.</p>';
    get('resources').replaceChildren();get('reading').textContent='';get('uncertainties').replaceChildren();
  }finally{if(request===sequence){
    get('plates').setAttribute('aria-busy','false');
    if(studyTarget)get('planet-studies').scrollIntoView({block:'start'});
  }}
}
document.querySelector('.skip').addEventListener('click',event=>{
  event.preventDefault();const target=get(section==='planet'?'reader':section==='object'?'object-reader':'catalog');target.focus();target.scrollIntoView();
});
get('hand-picker').addEventListener('change',e=>{
  if(e.target.name==='hand')location.hash=url(selected,stage,e.target.value);
});
function resizeDrawing(){
  const img=get('large-drawing'),frame=get('loupe'),factor=Number(get('zoom').value)/100;
  if(!img.naturalWidth)return;
  const fit=Math.min(frame.clientWidth/img.naturalWidth,frame.clientHeight/img.naturalHeight);
  img.style.width=Math.max(1,Math.floor(img.naturalWidth*fit*factor))+'px';
  img.style.marginInline='auto';get('zoom-value').textContent=get('zoom').value+'%';
}
function enlarge(drawing){
  const img=get('large-drawing');
  img.alt=drawing.alt;img.onload=resizeDrawing;img.src=drawing.src;
  get('enlarge-title').textContent=drawing.alt;get('zoom').value='100';get('enlarge').showModal();
  get('loupe').scrollTo(0,0);resizeDrawing();
}
get('object-enlarge').onclick=()=>enlarge(get('object-drawing'));
get('plates').addEventListener('click',e=>{
  const key=e.target.closest('[data-enlarge]')?.dataset.enlarge;
  if(key)enlarge(get('drawing-'+key));
});
get('zoom').oninput=resizeDrawing;
window.addEventListener('resize',()=>{if(get('enlarge').open)resizeDrawing();});
window.addEventListener('hashchange',render);
buildCatalog();
render();
