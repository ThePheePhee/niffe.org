const cache = new Map();

async function readSTL(path) {
  if (cache.has(path)) return cache.get(path);
  const pending = (async () => {
    const response = await fetch(path);
    if (!response.ok) throw new Error('Model download failed');
    const binary = await response.arrayBuffer();
    const view = new DataView(binary);
    const count = view.getUint32(80, true);
    if (binary.byteLength !== 84 + count * 50) throw new Error('Incomplete STL');
    const vertices = new Float32Array(count * 18);
    for (let face = 0; face < count; face++) {
      const offset = 84 + face * 50;
      const normal = [0,4,8].map(i => view.getFloat32(offset + i, true));
      for (let corner = 0; corner < 3; corner++) {
        const index = face * 18 + corner * 6;
        for (let axis = 0; axis < 3; axis++) {
          vertices[index + axis] = view.getFloat32(offset + 12 + corner*12 + axis*4, true);
          vertices[index + 3 + axis] = normal[axis];
        }
      }
    }
    return vertices;
  })();
  cache.set(path, pending);
  try { return await pending; } catch (error) { cache.delete(path); throw error; }
}

const vertex = `attribute vec3 pos,norm;
uniform vec4 camera;
uniform float aspect;
varying vec3 n;
varying vec3 p;
void main(){
  float c=cos(camera.x),s=sin(camera.x),t=cos(camera.y),u=sin(camera.y);
  mat3 rot=mat3(c,s*t,s*u,-s,c*t,c*u,0.,-u,t);
  vec3 q=rot*((pos-vec3(70.,70.,2.4))/70.);
  float perspective=3.8/(3.8-q.z);
  gl_Position=vec4(q.x*perspective*camera.z/aspect,q.y*perspective*camera.z,-q.z*.28,1.);
  n=rot*norm;p=pos;
}`;
const fragment = `precision mediump float;
varying vec3 n,p;
uniform vec3 tone;
uniform float engraved;
void main(){
  vec3 N=normalize(n);
  vec3 L=normalize(vec3(-.45,.6,.9));
  float diffuse=max(0.,dot(N,L));
  float spec=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),22.);
  float bottom=mix(1.,mix(.47,1.,smoothstep(3.21,4.79,p.z)),engraved);
  gl_FragColor=vec4(tone*(.36+.65*diffuse)*bottom+vec3(.31,.23,.15)*spec,1.);
}`;

export async function openModel(canvas, mode) {
  const gl = canvas.getContext('webgl', {alpha:true, antialias:true});
  if (!gl) throw new Error('3D graphics unavailable');
  const shaders = [];
  const buffers = [];
  const program = gl.createProgram();
  let observer, destroyEvents;
  function destroy() {
    observer?.disconnect(); destroyEvents?.();
    buffers.forEach(buffer => gl.deleteBuffer(buffer));
    shaders.forEach(shader => gl.deleteShader(shader));
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  try {
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);shaders.push(shader);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error('Shader unavailable');
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('3D program unavailable');
    gl.useProgram(program);
    const parts = mode==='engraved' ? [['venus-engraved.stl',[.77,.55,.34]]] :
      [['venus-carrier.stl',[.24,.145,.15]],['venus-inlay.stl',[.92,.72,.43]]];
    const arrays=await Promise.all(parts.map(([file])=>readSTL('models/'+file)));
    if (!canvas.isConnected) throw new Error('Viewer replaced');
    const meshes=arrays.map((data,index)=>{
      const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      return {buffer,count:data.length/6,tone:parts[index][1]};
    });
    const pos=gl.getAttribLocation(program,'pos'), norm=gl.getAttribLocation(program,'norm');
    const camera=gl.getUniformLocation(program,'camera'),aspect=gl.getUniformLocation(program,'aspect'),tone=gl.getUniformLocation(program,'tone');
    gl.uniform1f(gl.getUniformLocation(program,'engraved'),mode==='engraved'?1:0);
    gl.enable(gl.DEPTH_TEST);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(norm);gl.clearColor(0,0,0,0);
    let yaw=-.15,pitch=-.55,zoom=.83,drag=null;
    function draw(){
      const box=canvas.getBoundingClientRect();
      const ratio=Math.min(window.devicePixelRatio||1,2);
      const w=Math.max(1,Math.round(box.width*ratio)),h=Math.max(1,Math.round(box.height*ratio));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(camera,yaw,pitch,zoom*Math.min(1,w/h),0);gl.uniform1f(aspect,w/h);
      for(const mesh of meshes){
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(norm,3,gl.FLOAT,false,24,12);
        gl.uniform3fv(tone,mesh.tone);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
      }
    }
    function action(which){
      if(which==='reset'){yaw=-.15;pitch=-.55;zoom=.83;}
      if(which==='front'){yaw=0;pitch=0;zoom=.9;}
      if(which==='in'||which==='out')zoom=Math.max(.43,Math.min(2.4,zoom*(which==='in'?1.17:1/1.17)));
      draw();
    }
    const limit=angle=>Math.max(-Math.PI,Math.min(Math.PI,angle));
    const onDown=e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);};
    const onMove=e=>{if(drag?.id!==e.pointerId)return;yaw+=(e.clientX-drag.x)*.009;pitch=limit(pitch-(e.clientY-drag.y)*.009);drag.x=e.clientX;drag.y=e.clientY;draw();};
    const onUp=()=>{drag=null;};
    const onKey=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(e.key))return;e.preventDefault();
      if(e.key==='ArrowLeft')yaw-=.12;if(e.key==='ArrowRight')yaw+=.12;if(e.key==='ArrowUp')pitch=limit(pitch+.12);if(e.key==='ArrowDown')pitch=limit(pitch-.12);
      if(e.key==='Home')action('reset');else if(e.key==='+'||e.key==='-')action(e.key==='+'?'in':'out');else draw();};
    for(const [name,fn] of [['pointerdown',onDown],['pointermove',onMove],['lostpointercapture',onUp],['keydown',onKey]])canvas.addEventListener(name,fn);
    destroyEvents=()=>{for(const [name,fn] of [['pointerdown',onDown],['pointermove',onMove],['lostpointercapture',onUp],['keydown',onKey]])canvas.removeEventListener(name,fn);};
    observer=new ResizeObserver(draw);observer.observe(canvas);draw();
    return {action,destroy};
  } catch(error){destroy();throw error;}
}
