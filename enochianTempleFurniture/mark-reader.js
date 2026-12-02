const $ = selector => document.querySelector(selector);
const escape = text => String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const editions = {punch:'Punched archive',core:'Ferrite register',strata:'Signal terraces'};
const surfaces = {
  punch:'The score drops 0.8 mm into the face. Light passes through the nearby character holes, while the score has a solid floor.',
  core:'The trace rises 0.8 mm from the board in teal. The copper character terminals stand another 0.4 mm above it.',
  strata:'The ridge rises 0.8 mm from the field. The projecting feet and sloped roofs belong to the character towers.',
};

function bounds(feature,grid,whole){
  if(whole)return '0 0 140 140';
  const columns=feature.cells.map(cell=>cell.charCodeAt(0)-65);
  const rows=feature.cells.map(cell=>Number(cell.slice(1))-1);
  const x=grid.x[Math.min(...columns)],y=grid.y[Math.min(...rows)];
  const w=grid.x[Math.max(...columns)+1]-x,h=grid.y[Math.max(...rows)+1]-y;
  return [x-1.5,y-1.5,w+3,h+3].join(' ');
}

function linework(paths,model){
  return paths.map(path=>{
    if(path.points.length===1){
      const [x,y]=path.points[0];
      return '<circle cx="'+x+'" cy="'+(model?140-y:y)+'" r="'+path.width/2+'" fill="#e04d38" stroke="none"/>';
    }
    const points=path.points.map(([x,y])=>[x,model?140-y:y].join(',')).join(' ');
    return '<polyline points="'+points+'" stroke-width="'+Math.max(.8,path.width)+'"/>';
  }).join('');
}

function figure(file,title,box,lines,label,locations){
  const [x,y,w,h]=box.split(' ');
  const witness=file==='art/holden-venus.png';
  // The fixed source registration uses the outer rules at x=3,1047 and y=1,1042.
  const imageBounds=witness?'x="'+(6-3*128/1044)+'" y="'+(6-128/1041)+'" width="'+(1063*128/1044)+'" height="'+(1043*128/1041)+'"':'width="140" height="140"';
  return '<figure><svg viewBox="'+box+'" role="img" aria-label="'+escape(title+', '+label)+'"><svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="'+box+'" overflow="hidden"><image '+imageBounds+' preserveAspectRatio="none" href="'+file+'"/>'+
    '<g class="mark-overlay" fill="none" stroke="#e04d38" stroke-linecap="round" stroke-linejoin="round">'+lines+'</g>'+locations+'</svg></svg><figcaption>'+escape(title)+'</figcaption></figure>';
}

function locators(tokens,edition,grid,sourceGrid){
  const ring=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="2.55" stroke="#fff6dc" stroke-width=".65"/><circle cx="'+x+'" cy="'+y+'" r="2.55" stroke="#a53426" stroke-width=".32"/>';
  function backMap(v,from,to){
    const i=Math.min(from.length-2,Math.max(0,from.findIndex((p,i)=>i<from.length-1&&p<=v&&v<=from[i+1])));
    return to[i]+(v-from[i])*(to[i+1]-to[i])/(from[i+1]-from[i]);
  }
  const manuscript=[],plate=[];
  for(const t of tokens){
    const [sx,syUp]=t.source_xy,sy=140-syUp;
    const [px,pyUp]=t.locations[edition],py=140-pyUp;
    manuscript.push(ring(backMap(sx,grid.x,sourceGrid.x),backMap(sy,grid.y,sourceGrid.y)));
    if(Math.hypot(sx-px,sy-py)>.6){
      plate.push('<path d="M'+sx+','+sy+' L'+px+','+py+'" stroke="#fff1d3" stroke-width=".5"/><circle cx="'+sx+'" cy="'+sy+'" r=".45" fill="#a53426"/>');
    }
    plate.push(ring(px,py));
  }
  return [manuscript,plate].map(items=>'<g class="token-locators" fill="none">'+items.join('')+'</g>');
}

export function renderMarkReader(data,variant,state,onChange){
  const drawing=data.drawing;
  const feature=drawing.features.find(f=>f.id===state.id)??drawing.features[0];
  const sourceLines=state.highlight?linework(feature.sourcePaths,false):'';
  const modelLines=state.highlight?linework(feature.paths,true):'';
  const choices=drawing.features.map(f=>'<option value="'+f.id+'"'+(feature.id===f.id?' selected':'')+'>'+escape(f.cells.join('–')+' · '+f.label)+'</option>').join('');
  const addresses=[...new Set(Object.values(feature.relations??{}).flat())];
  const tokens=addresses.map(address=>{
    const [id,index]=address.split('.');
    return data.cells.find(c=>c.id===id).tokens[Number(index)];
  });
  const [sourceTokens,modelTokens]=state.locate?locators(tokens,variant,drawing.screenGrid,drawing.sourceGrid):['',''];
  const related=tokens.length?'<label><input id="mark-tokens" type="checkbox"'+(state.locate?' checked':'')+'> Locate related characters</label>':'';
  const pictures=figure('art/holden-venus.png','Manuscript witness',bounds(feature,drawing.sourceGrid,state.whole),sourceLines,feature.label,sourceTokens)+
    figure('digital/'+variant+'-plan.svg',editions[variant]+' · print plan',bounds(feature,drawing.screenGrid,state.whole),modelLines,feature.label,modelTokens);
  const shortcuts=[['a5-c5-saltire','Bottom saltire'],['a4-upper-bar','Paired bars'],['g4-h4-link','Cross-cell line'],['b3-ne-ring','Roundels']];
  $('#mark-reader').innerHTML='<div class="mark-copy"><p class="sup">Drawing in register</p><h3>Follow a mark</h3>'+
    '<label for="drawing-feature">Choose a feature</label><select id="drawing-feature">'+choices+'</select>'+
    '<div class="mark-shortcuts">'+shortcuts.map(([id,label])=>'<button type="button" data-mark="'+id+'">'+label+'</button>').join('')+'</div>'+
    '<div id="mark-observation" aria-live="polite"><h4>'+escape(feature.label)+'</h4><p>'+escape(feature.description)+'</p><p>'+surfaces[variant]+'</p></div>'+
    '<div class="mark-options"><label><input id="mark-highlight" type="checkbox"'+(state.highlight?' checked':'')+'> Highlight the stroke</label>'+
    related+'<label><input id="mark-whole" type="checkbox"'+(state.whole?' checked':'')+'> Show the whole plate</label></div>'+
    (state.locate&&tokens.length?'<p class="locator-key">Rings locate the same characters in each view. A fine leader shows where a module moved to clear the drawing.</p>':'')+
    '</div>'+
    '<div class="mark-figures">'+pictures+'</div>';
  $('#drawing-feature').onchange=e=>onChange({id:e.target.value},'#drawing-feature');
  $('.mark-shortcuts').onclick=e=>{const b=e.target.closest('[data-mark]');if(b)onChange({id:b.dataset.mark},'[data-mark="'+b.dataset.mark+'"]');};
  $('#mark-highlight').onchange=e=>onChange({highlight:e.target.checked},'#mark-highlight');
  $('#mark-whole').onchange=e=>onChange({whole:e.target.checked},'#mark-whole');
  const locate=$('#mark-tokens');if(locate)locate.onchange=e=>onChange({locate:e.target.checked},'#mark-tokens');
}
