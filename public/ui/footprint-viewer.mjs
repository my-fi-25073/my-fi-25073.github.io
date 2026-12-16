import * as THREE from 'three';
import { applyBoardLighting, boardPaint, boardMetalFinish, boardRenderer } from './board-rendering.mjs';
import {TrackballControls} from 'three/addons/controls/TrackballControls.js';
import {SVGLoader} from 'three/addons/loaders/SVGLoader.js';
import {switchGuide,graphicPoints,polygonPoints,worldContour,path,expandLayers,wallGeometry} from './footprint-geometry.mjs';
const $=s=>document.querySelector(s);
const compact=document.body.hasAttribute('data-footprint-compact');
const switchDiagram = compact && window.parent !== window && location.hash === '#switch-diagram';
try{
  const catalog=await fetch('./catalog.json').then(r=>{if(!r.ok)throw Error('Could not load list');return r.json();});
  const requested=new URL(location.href).searchParams.get('footprint')||'SW_MX_1u';
  const entry=catalog.find(e=>e.name===requested);if(!entry)throw Error('Unregistered source '+requested);
  const data=await fetch(entry.file).then(r=>{if(!r.ok)throw Error('Could not load source');return r.json();});
  const select=$('#footprint-select');for(const item of catalog){const o=new Option(item.name,item.name);o.selected=item.name===requested;select.add(o);}select.onchange=()=>{location.href='three.html?footprint='+encodeURIComponent(select.value);};
  $('#footprint-title').textContent=data.name;$('#footprint-source').textContent=data.original??data.name;if(data.sourceUrl)$('#source-link').href=data.sourceUrl;else $('#source-link').hidden=true;
  const host=$('#viewport'),renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;host.prepend(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-16,16,16,-16,.1,300);camera.position.set(10,-25,31);camera.up.set(0,0,1);let controls;
  function connect(target=new THREE.Vector3(0,0,-.8)){controls?.dispose();controls=new TrackballControls(camera,renderer.domElement);controls.staticMoving=true;controls.rotateSpeed=1;controls.zoomSpeed=1;controls.panSpeed=.5;controls.minZoom=.35;controls.maxZoom=12;controls.target.copy(target);controls.update();}connect();
  const activePointers=new Set();function cancelDrag(){if(!activePointers.size)return;const ids=[...activePointers];activePointers.clear();connect(controls.target.clone());for(const id of ids)if(renderer.domElement.hasPointerCapture(id))renderer.domElement.releasePointerCapture(id);}
  renderer.domElement.addEventListener('pointerdown',e=>activePointers.add(e.pointerId),true);window.addEventListener('pointerup',e=>{if(activePointers.has(e.pointerId))cancelDrag();},true);window.addEventListener('pointercancel',cancelDrag,true);renderer.domElement.addEventListener('lostpointercapture',cancelDrag);window.addEventListener('blur',cancelDrag);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelDrag();});window.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&e.buttons===0)cancelDrag();},true);
  const envMap = applyBoardLighting(renderer, scene);
  const composer = boardRenderer(renderer, scene, camera, 1000);
  const thickness=1.6,groups=new Map(),floating=[],picks=[],padLabels=[],refs=[],zoneGroups=[];
  // Switch diagrams use the MF40-R12AW red mask with its existing white silk.
  const mask = switchDiagram ? 0xb4051d : 0x292d32;
  const color=n=>n.endsWith('.Cu')?0xc0c0c0:n.endsWith('.Paste')?0x999da1:n.endsWith('.Mask')?mask:n.endsWith('.SilkS')?0xffffff:({'F.Fab':0xc4cbd3,'B.Fab':0xc4cbd3,'F.CrtYd':0xcc8ed9,'B.CrtYd':0xcc8ed9,'Dwgs.User':0x90b6e0,'Cmts.User':0x85b9e9,'Eco1.User':0xa8d4c9,'Eco2.User':0xd6bf8f,'User.4':0x939aa5,'Edge.Cuts':0xf0ca7b}[n]??0xb9c3d1);
  const isPhysical=n=>/^[FB]\.(Cu|Mask|Paste|SilkS)$/.test(n),back=n=>n.startsWith('B.'),zFor=(n,offset)=>back(n)?-thickness-offset:offset;
  const layerNames=new Set(['F.Mask','B.Mask',...data.pads.flatMap(p=>expandLayers(p.layers)),...data.graphics.map(g=>g.layer),...data.texts.map(t=>t.layer),...data.zones.flatMap(z=>z.layers.filter(n=>!/^In\d+/.test(n)))]);
  for(const name of layerNames){const g=new THREE.Group();g.name=name;g.visible=!name.endsWith('.Paste');groups.set(name,g);scene.add(g);const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=g.visible;input.dataset.layer=name;input.onchange=()=>g.visible=input.checked;label.append(input,document.createTextNode(name));$(isPhysical(name)?'#physical-layers':'#overlay-layers').append(label);}
  const drilled=data.pads.filter(p=>p.drill),pth=data.pads.filter(p=>p.kind==='thru_hole'),npth=data.pads.filter(p=>p.kind==='np_thru_hole'),copper=data.pads.filter(p=>p.kind!=='np_thru_hole');
  const cuts=data.graphics.filter(g=>g.layer==='Edge.Cuts');if(cuts.some(g=>!['circle','poly','rect'].includes(g.type)))throw Error('Unsupported Edge.Cuts geometry.');
  const holeContours=[...drilled.map(p=>worldContour(p,true)),...cuts.map(graphicPoints)];
  const graphicCoords=data.graphics.flatMap(graphicPoints),allCoords=[...graphicCoords,...data.pads.flatMap(p=>worldContour(p))];const max=Math.max(...allCoords.flatMap(p=>p.map(Math.abs))),bounds=max+2;
  function boardShape(side=null){const b=bounds,r=1.2,s=new THREE.Shape();s.moveTo(-b+r,-b);s.lineTo(b-r,-b);s.quadraticCurveTo(b,-b,b,-b+r);s.lineTo(b,b-r);s.quadraticCurveTo(b,b,b-r,b);s.lineTo(-b+r,b);s.quadraticCurveTo(-b,b,-b,b-r);s.lineTo(-b,-b+r);s.quadraticCurveTo(-b,-b,-b+r,-b);s.closePath();
    for(const p of drilled){const opens=side&&p.kind!=='np_thru_hole'&&expandLayers(p.layers).includes(side+'.Mask');s.holes.push(path(worldContour(p,!opens),true));}
    for(const cut of cuts)s.holes.push(path(graphicPoints(cut),true));
    if(side)for(const p of copper.filter(p=>!p.drill&&expandLayers(p.layers).includes(side+'.Mask')))s.holes.push(path(worldContour(p),true));return s;}
  const core=new THREE.Mesh(new THREE.ExtrudeGeometry(boardShape(),{depth:thickness,bevelEnabled:false,curveSegments:48}),boardPaint(false,{color:0xadb393}));core.position.z=-thickness;scene.add(core);$('#body').onchange=e=>core.visible=e.target.checked;
  for(const side of ['F','B']){const n=side+'.Mask',m=new THREE.Mesh(new THREE.ShapeGeometry(boardShape(side),48),boardPaint(true,{color:color(n),side:THREE.DoubleSide}));m.position.z=zFor(n,.002);groups.get(n).add(m);}
  function flatText(text,at,size,n,parent){const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font='600 96px Arial';c.width=Math.ceil(ctx.measureText(text).width)+24;c.height=128;ctx.font='600 96px Arial';ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,c.width/2,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();const m=new THREE.Mesh(new THREE.PlaneGeometry(size*c.width/128,size),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,depthWrite:false}));m.position.set(at[0],-at[1],zFor(n,.018));m.rotation.z=THREE.MathUtils.degToRad(at[2]||0);if(back(n))m.rotation.y=Math.PI;parent.add(m);return m;}
  function label(text,at,n,parent,height=16,z=null){const lines=text.split('\n'),c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font='600 42px Arial';c.width=Math.ceil(Math.max(...lines.map(t=>ctx.measureText(t).width)))+24;c.height=lines.length*52+12;ctx.fillStyle='rgba(21,28,37,.9)';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#'+color(n).toString(16).padStart(6,'0');ctx.font='600 42px Arial';ctx.textAlign='center';ctx.textBaseline='middle';lines.forEach((t,i)=>ctx.fillText(t,c.width/2,32+i*52));const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:true,depthWrite:false}));s.position.set(at[0],-at[1],z??zFor(n,.45));parent.add(s);floating.push({object:s,aspect:c.width/c.height,height:height*lines.length});return s;}
  function strip(a,b,width,n,parent,z=zFor(n,isPhysical(n)?.012:.12),tint=color(n)){const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<1e-9)return;const m=new THREE.Mesh(new THREE.PlaneGeometry(len,width),new THREE.MeshBasicMaterial({color:tint,side:THREE.DoubleSide}));m.position.set((a[0]+b[0])/2,-(a[1]+b[1])/2,z);m.rotation.z=Math.atan2(-dy,dx);parent.add(m);}
  // The PCB edge gold clips to near-white in the head-on studio reflection.
  const plating = switchDiagram
    ? { ...boardMetalFinish, color:0xdc991e, roughness:.43 }
    : { ...boardMetalFinish, color:0xc0c0c0 };
  for(const p of copper){for(const n of expandLayers(p.layers).filter(n=>n.endsWith('.Cu')||n.endsWith('.Paste'))){if(!groups.has(n))continue;const shape=path(worldContour(p));if(p.drill)shape.holes.push(path(worldContour(p,true),true));const m=new THREE.Mesh(new THREE.ShapeGeometry(shape,48),new THREE.MeshStandardMaterial({...(n.endsWith('.Cu') ? plating : {color:color(n),roughness:.5,metalness:.15}),side:THREE.DoubleSide}));m.position.z=zFor(n,n.endsWith('.Paste')?.008:.006);m.userData={type:p.drill?'PTH':'SMD',pad:p,layer:n};groups.get(n).add(m);picks.push(m);if(n.endsWith('.Cu'))padLabels.push(label(p.number,[p.x,p.y],n,groups.get(n),14,zFor(n,.35)));}
    if(p.drill){const wall=new THREE.Mesh(wallGeometry(worldContour(p,true),thickness),new THREE.MeshStandardMaterial({...plating,side:THREE.DoubleSide}));scene.add(wall);wall.userData={type:'PTH',pad:p};picks.push(wall);}}
  padLabels.forEach(object=>object.visible=false);
  for(const p of npth){const m=new THREE.Mesh(new THREE.ShapeGeometry(path(worldContour(p,true))),new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide}));m.position.z=.01;m.userData={type:'NPTH',pad:p};scene.add(m);picks.push(m);}
  const chocV2 = switchDiagram && data.name === 'SW_choc_v2_1u';
  const replaced = new Set();
  if (switchDiagram) {
    const pitch = switchGuide(data.graphics,'Dwgs.User',19.05) ?? switchGuide(data.graphics,'Eco1.User',19.05);
    const aperture = switchGuide(data.graphics,'Eco2.User',chocV2 ? 13.9 : 14,true);
    if (chocV2) {
      if (!pitch || !aperture) throw Error('Missing Choc v2 pitch or plate aperture');
      // The alternate 18 x 17 pitch and LED annotation are drawing aids.
      for (const g of data.graphics) {
        if ((g.layer === 'Dwgs.User' && g.type === 'line') ||
            (g.layer === 'Cmts.User' && g.type === 'rect')) replaced.add(g);
      }
    }
    // The square 14 mm courtyard is not the rounded plate opening.
    if (aperture) {
      const courtyard = switchGuide(data.graphics,'F.CrtYd',14);
      courtyard?.sources.forEach(g => replaced.add(g));
    }
    // Twice the 0.12 mm front silk gives ~1.5 CSS pixels on a 390 px phone.
    const style = SVGLoader.getStrokeStyle(.24);
    for (const guide of [pitch, aperture]) {
      if (!guide) continue;
      const geometry = SVGLoader.pointsToStroke(guide.points.map(([x,y])=>new THREE.Vector2(x,-y)),style);
      if (!geometry) throw Error('Empty switch guide geometry');
      const silk = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color:color('F.SilkS'),side:THREE.DoubleSide}));
      // The bottom Choc v2 pad reaches 6.9 mm. Keep the ink above the mask
      // (0.002) but behind exposed copper (0.006) where their widths overlap.
      silk.position.z = zFor('F.SilkS',chocV2 ? .004 : .012);
      scene.add(silk);
      guide.sources.forEach(g => replaced.add(g));
    }
  }
  for(const g of data.graphics){if(g.layer==='Edge.Cuts'||replaced.has(g))continue;const points=graphicPoints(g),parent=groups.get(g.layer);for(let i=1;i<points.length;i++)strip(points[i-1],points[i],g.width,g.layer,parent);if(['solid','yes'].includes(g.fill)&&['poly','circle','rect'].includes(g.type)){const mesh=new THREE.Mesh(new THREE.ShapeGeometry(path(points)),new THREE.MeshBasicMaterial({color:color(g.layer),side:THREE.DoubleSide}));mesh.position.z=zFor(g.layer,isPhysical(g.layer)?.013:.12);parent.add(mesh);}}
  const heightVolumes=new THREE.Group();scene.add(heightVolumes);
  for(const t of data.texts){
    if (chocV2 && ['19.05 spacing','18x17 spacing','LED'].includes(t.text)) continue;
    if(t.kind!=='user'||/\$\{REFERENCE\}|REF\*\*/u.test(t.text))continue;const parent=groups.get(t.layer);let object;if(t.layer.endsWith('.SilkS'))object=flatText(t.text,t.at,t.size[1],t.layer,parent);else object=label(t.text,t.at,t.layer,parent,t.kind==='user'?16:15);if(t.kind!=='user')refs.push(object);if(t.hidden)object.visible=false;
    const match=t.text.match(/([\d.]+)mm height max/);if(match){const area=data.graphics.find(g=>g.type==='rect'&&g.layer===t.layer);if(!area)throw Error('Missing height restriction outline');const h=Number(match[1]),[x,y]=area.start,[u,v]=area.end;const group=new THREE.Group();parent.add(group);zoneGroups.push({group,kind:'height'});const geom=new THREE.BoxGeometry(Math.abs(u-x),Math.abs(v-y),h),mesh=new THREE.Mesh(geom,new THREE.MeshBasicMaterial({color:color(t.layer),transparent:true,opacity:.09,depthWrite:false}));mesh.position.set((u+x)/2,-(v+y)/2,h/2);group.add(mesh);const edge=new THREE.LineSegments(new THREE.EdgesGeometry(geom),new THREE.LineBasicMaterial({color:color(t.layer)}));edge.position.copy(mesh.position);group.add(edge);object.position.z=h+.35;}}
  for(const zone of data.zones){const pts=polygonPoints(zone.segments),n=zone.layers.includes('F.Cu')?'F.Cu':zone.layers.includes('B.Cu')?'B.Cu':zone.layers[0];const group=new THREE.Group();scene.add(group);zoneGroups.push({group,kind:'keepout',layer:n});const loop=[...pts,pts[0]],z=zFor(n,.15);for(let i=1;i<loop.length;i++)strip(loop[i-1],loop[i],.06,n,group,z,0xe8a776);
    // Clip hatch lines against the actual (possibly curved) polygon.
    const ks=pts.map(([x,y])=>x-y);for(let k=Math.min(...ks);k<=Math.max(...ks);k+=.5){const hits=[];for(let i=1;i<loop.length;i++){const a=loop[i-1],b=loop[i],fa=a[0]-a[1]-k,fb=b[0]-b[1]-k;if((fa<=0&&fb>0)||(fb<=0&&fa>0)){const t=fa/(fa-fb);hits.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}hits.sort((a,b)=>a[1]-b[1]);for(let i=0;i+1<hits.length;i+=2)strip(hits[i],hits[i+1],.035,n,group,z,0xcb9168);}
    const details=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('p');summary.textContent=zone.name+' · '+n;text.className='small';text.textContent=zone.layers.join(', ')+' — '+zone.rules.map(r=>r.join(': ')).join(' / ');details.append(summary,text);$('#zone-rules').append(details);
  }
  if(data.zones.some(z=>z.layers.some(n=>/^In\d+/.test(n))))$('#inner-note').textContent='Inner layer Keepout layer rules are listed below. The footprint does not specify layer thickness; inner layer Z  positions are unavailable.';
  $('#keepout').onchange=e=>zoneGroups.filter(z=>z.kind==='keepout').forEach(z=>z.group.visible=e.target.checked);
  $('#height-volume').onchange=e=>zoneGroups.filter(z=>z.kind==='height').forEach(z=>z.group.visible=e.target.checked);
  for(const [id,kind] of [['keepout','keepout'],['height-volume','height']]){const exists=zoneGroups.some(z=>z.kind===kind);$('#'+id).disabled=!exists;$('#'+id).checked=exists;if(!exists)$('#'+id).parentElement.title='No data in this source.';}
  $('#labels').onchange=e=>padLabels.forEach(l=>l.visible=e.target.checked);$('#references').onchange=e=>refs.forEach(l=>l.visible=e.target.checked);
  const counts={smd:copper.filter(p=>!p.drill).length,pth:pth.length,npth:npth.length,edgeCuts:cuts.length};$('#counts').textContent=`SMD ${counts.smd} · Plated hole ${counts.pth} · Non-plated hole ${counts.npth} · Edge.Cuts Cutaway ${counts.edgeCuts}`;
  let viewportWidth=0,viewportHeight=0,viewportRatio=0;
  function resize(){
    const w=host.clientWidth,h=host.clientHeight,ratio=Math.min(devicePixelRatio,2);
    if(w<=0||h<=0)return false;
    if(w===viewportWidth&&h===viewportHeight&&ratio===viewportRatio)return true;
    viewportWidth=w;viewportHeight=h;viewportRatio=ratio;
    // Canvas allocation clears the drawing buffer. Resize only in the render
    // callback, so a complete frame is drawn before the browser can paint it.
    renderer.setDrawingBufferSize(w,h,ratio);
    composer.resize(w,h,ratio);
    const aspect=w/h,span=bounds*(switchDiagram ? 1.15/Math.min(1,aspect) : 1.3);camera.left=-span*aspect;camera.right=span*aspect;camera.top=span;camera.bottom=-span;camera.updateProjectionMatrix();controls.handleResize();
    return true;
  }
  function view(mode){cancelDrag();camera.zoom=1;if(mode==='top'){camera.position.set(0,0,42);camera.up.set(0,1,0);}else if(mode==='bottom'){camera.position.set(0,0,-42);camera.up.set(0,1,0);}else{camera.position.set(10,-25,31);camera.up.set(0,0,1);}camera.updateProjectionMatrix();connect(new THREE.Vector3(0,0,-thickness/2));}
  const viewMode = $('#view-mode');
  viewMode.addEventListener('change', () => view(viewMode.value));
  const defaultView = 'top';
  $('#reset').onclick=()=>{ viewMode.value=defaultView; viewMode.dispatchEvent(new Event('change',{bubbles:true})); };
  view(defaultView);
  if (switchDiagram) {
    $('.toolbar').remove();
    const canvas=renderer.domElement;
    canvas.tabIndex=0;
    canvas.setAttribute('role','application');
    canvas.setAttribute('aria-label', '3D footprint. Arrow keys rotate, plus and minus zoom, Home resets.');
    canvas.addEventListener('keydown',event=>{
      if(event.altKey || event.metaKey || event.ctrlKey) return;
      const key=event.key;
      if(key==='Home') view(defaultView);
      else if(['+','=','-'].includes(key)) {
        const factor=key==='-' ? 1/1.2 : 1.2;
        camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom);
        camera.updateProjectionMatrix();
      } else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key)) {
        const horizontal=key==='ArrowLeft'||key==='ArrowRight';
        const axis=new THREE.Vector3(horizontal?0:1,horizontal?1:0,0).applyQuaternion(camera.quaternion);
        const angle=(key==='ArrowLeft'||key==='ArrowUp' ? 1 : -1)*Math.PI/12;
        camera.position.sub(controls.target).applyAxisAngle(axis,angle).add(controls.target);
        camera.up.applyAxisAngle(axis,angle);
        controls.update();
      } else return;
      event.preventDefault();
    });
  }
  $('#status').textContent=`Preview board ${(bounds*2).toFixed(2)} × ${(bounds*2).toFixed(2)} × 1.6 mm`;
  renderer.setAnimationLoop(()=>{if(!resize())return;controls.update();camera.updateMatrixWorld();const unit=(camera.top-camera.bottom)/(camera.zoom*viewportHeight);floating.forEach(({object,aspect,height})=>object.scale.set(unit*height*aspect*(compact?.65:1),unit*height*(compact?.65:1),1));composer.render();$('#camera-state').textContent=JSON.stringify({name:data.name,counts,activePointers:activePointers.size,position:camera.position.toArray(),layers:Object.fromEntries([...groups].map(([k,v])=>[k,v.visible]))});});
  window.addEventListener('pagehide',()=>{renderer.setAnimationLoop(null);controls.dispose();composer.dispose();envMap.dispose();renderer.dispose();},{once:true});
}catch(error){$('#error').hidden=false;$('#error').style.display='block';$('#error').textContent=error.message;$('#status').textContent='Display error — Original geometry could not be displayed.';throw error;}
