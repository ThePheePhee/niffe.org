const objects = {
  table: {name:'The Holy Table', intro:'The inscribed tabletop and the arrangement of the instruments.'},
  aemeth: {name:'Sigillum Dei Aemeth', intro:'The two faces of Dee’s great wax seal.'},
  ring: {name:'The PELE Ring', intro:'A gold signet with four letters around its central device.'},
  lamen: {name:'The Lamen', intro:'The inscribed plate worn at the breast.'}
};
const ensigns={name:'The Seven Ensigns of Creation',intro:'Seven planetary drawings in Roman and Enochian hands.'};
const cache=new Map();
const el=id=>document.getElementById(id);
const make=(tag,text)=>Object.assign(document.createElement(tag),text===undefined?{}:{textContent:text});
const folder=id=>'furniture/'+id+'/';
const link=(href,text)=>Object.assign(make('a',text),{href});
const viewKey=(view,index)=>view.id||view.label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||String(index+1);
// Centres measured on Casaubon's impression, clockwise from the top.
const ensignLocations=[
  {planet:'Venus',print:[49.5,13.1],set:[49.4,13]}, {planet:'Sun',print:[78.6,27.2],set:[79,27.1]},
  {planet:'Mars',print:[85.8,59],set:[86.6,59.3]}, {planet:'Jupiter',print:[64.9,83.4],set:[65,84.2]},
  {planet:'Mercury',print:[32.7,82.9],set:[32.5,83.5]}, {planet:'Saturn',print:[13,57.9],set:[12.5,58.1]},
  {planet:'Moon',print:[20.5,26.9],set:[20,26.5]}
];
function positionEnsignLinks(inFittedPlan) {
  el('table-positions').replaceChildren(...ensignLocations.map(location=>{
    const [x,y]=inFittedPlan?location.set:location.print;
    const a=link('#'+location.planet.toLowerCase()+(inFittedPlan?'-enochian-table':''),location.planet);
    a.style.left=x+'%';a.style.top=y+'%';return a;
  }));
}

export const furnitureNames=Object.fromEntries(Object.entries(objects).map(([id,item])=>[id,item.name]));
export function getObject(id) {
  if(!cache.has(id)) cache.set(id,fetch(folder(id)+'entry.json').then(r=>{
    if(!r.ok)throw new Error('Object record unavailable');
    return r.json();
  }).catch(e=>{cache.delete(id);throw e;}));
  return cache.get(id);
}
export function objectRoute(hash) {
  const id=hash.split('-')[0];
  return Object.hasOwn(objects,id)?{id,view:hash.slice(id.length+1)}:null;
}
export function buildCatalog() {
  const catalog=el('catalog-objects'),nav=el('furniture-index');
  el('locate-ensigns').onchange=e=>{el('table-positions').hidden=!e.target.checked;};
  for(const [id,item] of Object.entries({...objects,venus:ensigns})){
    const card=link(id==='venus'?'#venus-compare-table':'#'+id);card.className='catalog-card catalog-'+id;
    const frame=make('div');frame.className='card-drawing';
    const img=make('img');img.alt='';frame.append(img);
    const copy=make('div');copy.className='card-copy';
    copy.append(make('h3',item.name),make('p',item.intro));
    card.append(frame,copy);catalog.append(card);
    if(id==='venus'){img.src='planets/venus/enochian-table.svg';continue;}
    const navItem=link('#'+id,item.name);nav.append(navItem);
    getObject(id).then(data=>{
      img.src=folder(id)+(data.thumbnail||data.views[0].file);
    }).catch(()=>{frame.hidden=true;});
  }
}
export function selectObjectNav(id){
  el('furniture-index').querySelectorAll('a').forEach(a=>{
    if(a.hash==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
}
export function showObject(id,data,wanted){
  const views=data.views, index=Math.max(0,views.findIndex((v,i)=>viewKey(v,i)===wanted));
  const view=views[index], file=folder(id)+view.file;
  el('object-type').textContent=data.subtitle;
  el('object-title').textContent=data.title;
  el('object-summary').textContent=data.summary;
  el('object-views').replaceChildren(...views.map((v,i)=>{
    const a=link('#'+id+(i?'-'+viewKey(v,i):''),v.label);
    if(i===index)a.setAttribute('aria-current','page');
    return a;
  }));
  el('object-figure').classList.toggle('portrait',id==='ring'&&view.file.endsWith('.webp'));
  const mapped=id==='table'&&['table-set.svg','table-plan.svg','casaubon-1659.png'].includes(view.file);
  el('object-figure').classList.toggle('mapped',mapped);
  if(mapped)positionEnsignLinks(view.file==='table-set.svg');
  el('position-control').hidden=!mapped;
  el('table-positions').hidden=!mapped||!el('locate-ensigns').checked;
  const img=el('object-drawing');img.alt=data.title+' · '+view.label;img.src=file;
  el('object-caption').textContent=view.caption;
  const notes=el('object-notes');notes.replaceChildren();
  for(const note of data.notes){notes.append(make('h3',note.title),make('p',note.text));}
  el('object-sources').replaceChildren(...data.sources.map(source=>{
    const a=link(source.url,source.label);a.target='_blank';a.rel='noreferrer';return a;
  }));
  const download=link(file,'Download '+view.label+' ('+view.file.split('.').pop().toUpperCase()+')');
  download.download=id+'-'+view.file;el('object-downloads').replaceChildren(download);
  el('related-objects').replaceChildren(...(data.related||[]).map(item=>link(item.href,item.label)));
  return view.label;
}
