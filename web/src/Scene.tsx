import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {Floor,Project,HAState,Selection,Furniture} from './types';
import {bounds,centroid,len} from './geometry';
import {createDeviceModel,deviceStatus,deviceStyle} from './deviceModels';
import {buildWallGeometry,wallJoins} from './wallGeometry';
const mat=(color:THREE.ColorRepresentation,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
function box(w:number,h:number,d:number,m:THREE.Material,x=0,y=0,z=0){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;return o}
function chair(w:number,d:number,h:number,m:THREE.Material){const g=new THREE.Group(),wood=mat('#876e57');g.add(box(w,.09,d,m,0,h*.45,0),box(w,h*.5,.09,m,0,h*.72,d*.42));for(const x of [-w*.35,w*.35])for(const z of [-d*.35,d*.35])g.add(box(.055,h*.45,.055,wood,x,h*.22,z));return g}
function furniture(x:Furniture,p:Project){const g=new THREE.Group(),m=mat(x.color??p.materials.find(m=>m.id===x.materialId)?.color??'#b5b6ab'),soft=mat('#eee8dc'),wood=mat('#9b8066'),dark=mat('#3c484f'),w=x.width,d=x.depth,h=x.height,k=x.kind.toLowerCase();
if(/sofa|couch|沙发/.test(k)){g.add(box(w,h*.24,d,m,0,h*.12,0),box(w*.84,h*.22,d*.7,soft,0,h*.34,-d*.08),box(w,h*.65,d*.2,m,0,h*.62,d*.38));for(const s of [-1,1])g.add(box(w*.095,h*.45,d*.88,m,w*.45*s,h*.52,0));}
else if(/bed|床/.test(k)){g.add(box(w,h*.23,d,wood,0,h*.12,0),box(w*.94,h*.32,d*.92,soft,0,h*.38,0),box(w,h,d*.09,m,0,h*.5,d*.46),box(w*.89,h*.08,d*.56,m,0,h*.57,-d*.17));for(const s of [-1,1])g.add(box(w*.4,h*.12,d*.18,soft,s*w*.23,h*.59,d*.27));}
else if(/chair|stool|椅/.test(k)){g.add(chair(w,d,h,m));}
else if(/table|desk|桌/.test(k)){g.add(box(w,h*.12,d,m,0,h*.94,0));for(const a of [-1,1])for(const b of [-1,1])g.add(box(.07,h*.88,.07,wood,a*w*.42,h*.44,b*d*.4));}
else if(/toilet|马桶/.test(k)){const bowl=new THREE.Mesh(new THREE.CylinderGeometry(w*.45,w*.27,h*.55,32),soft);bowl.scale.z=d/w*.82;bowl.position.set(0,h*.28,-d*.08);g.add(bowl,box(w*.88,h*.5,d*.22,soft,0,h*.75,d*.35));}
else if(/tv|电视/.test(k)){g.add(box(w,h,d*.2,dark,0,h*.53,0),box(w*.95,h*.9,d*.025,mat('#182b36'),0,h*.53,-d*.115),box(w*.28,h*.08,d,wood,0,h*.04,0));}
else if(/plant|植物/.test(k)){const pot=new THREE.Mesh(new THREE.CylinderGeometry(w*.42,w*.27,h*.27,24),wood);pot.position.y=h*.135;g.add(pot);for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.SphereGeometry(w*.27,12,8),mat('#52816a'));leaf.scale.set(.75,1.7,.45);leaf.position.set(Math.sin(i*2.4)*w*.255,h*.48+(i%3)*h*.13,Math.cos(i*2.4)*d*.24);leaf.rotation.z=(i-3)*.19;g.add(leaf)}}
else {g.add(box(w,h,d,m,0,h*.5,0));if(/cabinet|wardrobe|柜/.test(k))for(let i=1;i<=2;i++)g.add(box(w*.93,.025,.025,dark,0,h*i/3,-d*.51));}
g.position.set(x.position[0],x.elevation??0,x.position[1]);g.rotation.y=-x.rotation;return g}
interface Props{project:Project;floor:Floor;dark:boolean;states:Record<string,HAState>;selection?:Selection|null;onSelect?:(s:Selection)=>void;fullWalls?:boolean;resetToken?:number;glass?:boolean;quality?:'high'|'balanced';spin?:boolean;immersive?:boolean;modeFilter?:'all'|'lighting'|'shade'|'environment'|'security';viewAngle?:'perspective'|'top'|'front';navigation?:'move'|'rotate'|'zoom';showLabels?:boolean}
export function Scene({project,floor,dark,states,selection,onSelect,fullWalls=false,resetToken=0,glass=false,quality='high',spin=false,immersive=false,modeFilter='all',viewAngle='perspective',navigation='rotate',showLabels=true}:Props){const host=useRef<HTMLDivElement>(null),cb=useRef(onSelect),stateRef=useRef(states),updateStates=useRef<((s:Record<string,HAState>)=>void)|null>(null),[error,setError]=useState('');cb.current=onSelect;stateRef.current=states;
const modelTypes=floor.devices.map(d=>deviceStyle(d,states[d.entityId])).join('|');
useEffect(()=>{if(!host.current)return;let renderer:THREE.WebGLRenderer;try{renderer=new THREE.WebGLRenderer({antialias:devicePixelRatio<2,alpha:true,powerPreference:'low-power'})}catch{setError('当前浏览器无法启用 WebGL，请切换至 2D 视图');return}setError('');const el=host.current;renderer.setPixelRatio(Math.min(devicePixelRatio||1,quality==='balanced'?1:window.innerWidth<700?1.3:1.8));renderer.shadowMap.enabled=!glass&&quality==='high'&&window.innerWidth>=700;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;el.appendChild(renderer.domElement);const scene=new THREE.Scene(),b=bounds(floor),cx=b.x+b.w/2,cz=b.z+b.d/2,span=Math.max(b.w,b.d,6),camera=new THREE.OrthographicCamera(-span,span,span,-span,.01,span*20);camera.position.set(viewAngle==='top'?cx:cx+span*.82,viewAngle==='top'?span*2:viewAngle==='front'?span*.30:span*1.12,viewAngle==='top'?cz+.01:cz+span*.88);if(viewAngle==='front')camera.position.set(cx,span*.3,cz+span*1.7);const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(cx,0,cz);orbit.enableDamping=false;if(navigation==='move')orbit.mouseButtons.LEFT=THREE.MOUSE.PAN;if(navigation==='zoom')orbit.mouseButtons.LEFT=THREE.MOUSE.DOLLY;orbit.maxPolarAngle=Math.PI*.47;orbit.minZoom=.45;orbit.maxZoom=4;orbit.update();scene.add(new THREE.HemisphereLight(dark?'#a6b9d8':'#f6f8ff',dark?'#354253':'#a99a85',dark?2.3:2.5));const sun=new THREE.DirectionalLight(dark?'#b4c7ff':'#fff6df',dark?2:3.1);sun.position.set(cx+span,span*1.5,cz-span*.7);sun.castShadow=renderer.shadowMap.enabled;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-span;sun.shadow.camera.right=span;sun.shadow.camera.top=span;sun.shadow.camera.bottom=-span;sun.shadow.bias=-.0005;scene.add(sun);if(floor.rooms.length===0)scene.add(box(b.w+1,.1,b.d+1,mat(dark?'#2d3847':'#dce5e8'),cx,-.1,cz));if(!immersive){const grid=new THREE.GridHelper(span*2,Math.round(span*10),dark?'#4e6575':'#c4d5df',dark?'#2d414b':'#e3ebf0');grid.position.set(cx,-.18,cz);scene.add(grid)}
const materials=new Map(project.materials.map(x=>[x.id,mat(x.color,x.roughness)]));const selectable:THREE.Object3D[]=[],stateful:{entity:string;update:(s:HAState|undefined)=>boolean}[]=[];function tag(o:THREE.Object3D,s:Selection){o.userData.selection=s;selectable.push(o);if(selection?.id===s.id){const outline=new THREE.BoxHelper(o,0x268ac6);scene.add(outline)}}
for(const r of floor.rooms){const sh=new THREE.Shape(r.polygon.map(p=>new THREE.Vector2(p[0],-p[1])));const floorMat=glass?mat(dark?'#9baac5':'#e4e6e4',.95):(materials.get(r.floorMaterialId??'floor')??mat('#cfc2a9'));const base=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.12,bevelEnabled:false}),mat(dark?'#243d64':'#b4c4d1'));base.rotation.x=-Math.PI/2;base.position.y=-.12;scene.add(base);const mesh=new THREE.Mesh(new THREE.ShapeGeometry(sh),floorMat);mesh.rotation.x=-Math.PI/2;mesh.position.y=.015;mesh.receiveShadow=true;scene.add(mesh);tag(mesh,{type:'room',id:r.id});if((immersive&&modeFilter==='all'&&selection?.id!==r.id)||!showLabels)continue;const c=centroid(r),canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.font='600 48px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=dark?'#f2f6fa':'#283a43';ctx.strokeStyle=dark?'#243441':'#f5f4f0';ctx.lineWidth=5;ctx.strokeText(r.name,256,64,475);ctx.fillText(r.name,256,64,475);const tex=new THREE.CanvasTexture(canvas),label=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true,toneMapped:false}));label.position.set(c[0],.82,c[1]);label.scale.set(Math.min(span*.3,3.1),.6,1);scene.add(label)}
// Continuous architectural geometry per wall. Corner mitres and T-junction trims
// remove transparent overlapping end caps. Apertures are cut from the wall mesh.
for(const w of floor.walls){
 if(w.virtual)continue;
 const l=len(w.start,w.end),H=fullWalls?w.height:Math.min(w.height,.85),angle=-Math.atan2(w.end[1]-w.start[1],w.end[0]-w.start[0]),g=new THREE.Group();g.position.set(w.start[0],0,w.start[1]);g.rotation.y=angle;
 const clear=glass||w.transparent,wm=clear?new THREE.MeshStandardMaterial({color:dark?'#b9d2ef':'#d9e4e9',transparent:true,opacity:dark?.30:.24,depthWrite:false,roughness:.43,metalness:.03,side:THREE.FrontSide}):(materials.get(w.materialId)??mat('#ecece4'));
 const frameM=mat(dark?'#9eb9d2':'#b9cedd',.48),intervals=floor.openings.filter(o=>o.wallId===w.id).sort((a,b)=>a.offset-b.offset),wall=buildWallGeometry(w,intervals,H,wallJoins(w,floor.walls,H,!fullWalls)),solid=new THREE.Mesh(wall.mesh,wm);
 solid.castShadow=!clear;solid.receiveShadow=!clear;g.add(solid);
 if(clear){const outline=new THREE.LineSegments(wall.top,new THREE.LineBasicMaterial({color:dark?'#b3cbeb':'#9bb7c8',transparent:true,opacity:.44,depthWrite:false}));g.add(outline)}else wall.top.dispose();
 for(const o of intervals){
  const a=Math.max(0,o.offset-o.width/2),z=Math.min(l,o.offset+o.width/2),bot=Math.min(o.bottom,H),top=Math.min(o.bottom+o.height,H),apertureHeight=top-bot;
  if(apertureHeight<=.015||z-a<=.02)continue;
  const width=z-a,frame=Math.min(.038,width*.06,apertureHeight*.10),frameDepth=Math.min(w.thickness+.018,.16),center=(a+z)/2;
  if(o.type==='window'){
   const pane=new THREE.MeshStandardMaterial({color:dark?'#92bbc9':'#a5c8d9',opacity:.25,transparent:true,roughness:.25,depthWrite:false,side:THREE.FrontSide});
   g.add(box(Math.max(.005,width-frame*2),Math.max(.005,apertureHeight-frame*2),.018,pane,center,(bot+top)/2,0));
   for(const y of [bot+frame/2,top-frame/2])g.add(box(width,frame,frameDepth,frameM,center,y,0));
   for(const x of [a+frame/2,z-frame/2])g.add(box(frame,apertureHeight-frame*2,frameDepth,frameM,x,(bot+top)/2,0));
   if(width>1.05)g.add(box(frame*.82,apertureHeight-frame*2,frameDepth,frameM,center,(bot+top)/2,0));
  }
  if(o.type==='door'){
   // One clean frame around the opening. Leaf pivots independently of the wall.
   for(const x of [a+frame/2,z-frame/2])g.add(box(frame,apertureHeight,frameDepth,frameM,x,(bot+top)/2,0));
   if(o.bottom+o.height<=H+.001)g.add(box(width-frame*2,frame,frameDepth,frameM,center,top-frame/2,0));
   if(o.hasLeaf){
    const pivot=new THREE.Group(),direction=(o.hinge==='start'?1:-1)*(o.swing==='outward'?-1:1),leafW=Math.max(.04,width-frame*2),leafH=Math.max(.02,apertureHeight-frame),hinge=o.hinge==='start'?a+frame:z-frame;
    pivot.position.set(hinge,bot,0);const s=stateRef.current[o.entityId??''];pivot.rotation.y=s?.state==='on'||s?.state==='open'?direction*Math.PI/2:0;
    const leaf=clear?new THREE.MeshStandardMaterial({color:dark?'#a4b8ce':'#d0b99a',transparent:true,opacity:.52,depthWrite:false,roughness:.55,side:THREE.FrontSide}):mat('#ba9b79');
    const local=o.hinge==='start'?leafW/2:-leafW/2;pivot.add(box(leafW,leafH,.044,leaf,local,leafH/2,0));
    if(leafH>.55)pivot.add(box(.09,.028,.038,frameM,o.hinge==='start'?leafW*.86:-leafW*.86,leafH*.50,.035));
    g.add(pivot);
    if(o.entityId)stateful.push({entity:o.entityId,update:s=>{const next=s?.state==='on'||s?.state==='open'?direction*Math.PI/2:0;if(pivot.rotation.y===next)return false;pivot.rotation.y=next;return true}});
   }
  }
 }
 scene.add(g);tag(g,{type:'wall',id:w.id});
}
for(const f of floor.furniture){const g=furniture(f,project);if(glass)g.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshStandardMaterial&&!/tv|电视/i.test(f.kind)){o.material.color.lerp(new THREE.Color(dark?'#a9b8ca':'#dce4e8'),.50)}});scene.add(g);tag(g,{type:'furniture',id:f.id})}
// Render real, selectable procedural device models. A compact billboard provides
// identification and availability without painting the whole object a state color.
const visibleDevices=floor.devices.filter(d=>modeFilter==='all'||({lighting:['light','switch'],shade:['cover'],environment:['sensor','climate','fan','humidifier','weather','vacuum'],security:['binary_sensor','alarm_control_panel','lock','camera']}[modeFilter]??[]).includes(d.entityId.split('.')[0]));
for(const d of visibleDevices){
 const model=createDeviceModel(d,dark,stateRef.current[d.entityId]),g=model.group,selected=selection?.type==='device'&&selection.id===d.id;
 g.position.set(d.position[0],Math.max(.06,d.position[1]),d.position[2]);g.scale.set(...d.scale);g.rotation.set(...d.rotation);scene.add(g);g.updateMatrixWorld(true);model.update(stateRef.current[d.entityId]);tag(g,{type:'device',id:d.id});
 // Keep labels on sparse scenes (and selected devices on crowded floors).
 let updateLabel:(s:HAState|undefined)=>boolean=()=>false;
 if(showLabels&&(selected||visibleDevices.length<=18)){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=100;const ctx=canvas.getContext('2d')!,texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}));const box3=new THREE.Box3().setFromObject(g),labelW=Math.min(4,Math.max(1.9,span*.22)),labelH=labelW*100/512;
  sprite.position.set(g.position.x,box3.max.y+labelH*.65,g.position.z);sprite.scale.set(labelW,labelH,1);sprite.renderOrder=20;sprite.userData.selection={type:'device',id:d.id};scene.add(sprite);selectable.push(sprite);
  let prior='';
  updateLabel=s=>{const status=deviceStatus(s),name=String(d.name??s?.attributes?.friendly_name??d.entityId.split('.')[1]??d.kind),parts=Array.from(name),text=parts.length>14?parts.slice(0,13).join('')+'…':name,k=text+'|'+status.color;if(k===prior)return false;prior=k;ctx.clearRect(0,0,512,100);ctx.font='600 39px system-ui, sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';const width=Math.min(500,Math.max(124,ctx.measureText(text).width+94)),x=(512-width)/2;ctx.beginPath();ctx.roundRect(x,10,width,80,24);ctx.fillStyle=dark?'rgba(22,42,69,.92)':'rgba(247,251,255,.95)';ctx.fill();ctx.strokeStyle=selected?'#4cc9b0':dark?'rgba(194,222,250,.52)':'rgba(75,117,151,.35)';ctx.lineWidth=selected?4:2;ctx.stroke();ctx.beginPath();ctx.arc(x+27,50,9,0,Math.PI*2);ctx.fillStyle=status.color;ctx.fill();ctx.fillStyle=dark?'#eef6ff':'#20384d';ctx.fillText(text,x+49,50,width-59);texture.needsUpdate=true;return true};
  updateLabel(stateRef.current[d.entityId]);
 }
 stateful.push({entity:d.entityId,update:s=>{const changed=model.update(s),labelChanged=updateLabel(s);return changed||labelChanged}});
}
const render=()=>renderer.render(scene,camera);updateStates.current=s=>{let changed=false;for(const controller of stateful)changed=controller.update(s[controller.entity])||changed;if(changed)render()};const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;const aspect=w/h,size=span*(immersive?.70:.86)*Math.max(1,1.15/aspect);camera.left=-size*aspect;camera.right=size*aspect;camera.top=size;camera.bottom=-size;camera.updateProjectionMatrix();renderer.setSize(w,h);render()};const ro=new ResizeObserver(resize);ro.observe(el);orbit.addEventListener('change',render);let start=[0,0];const down=(e:PointerEvent)=>{start=[e.clientX,e.clientY]},up=(e:PointerEvent)=>{if(Math.hypot(e.clientX-start[0],e.clientY-start[1])>5||!cb.current)return;const r=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const hits=ray.intersectObjects(selectable,true).map(hit=>{let o:THREE.Object3D|null=hit.object;while(o&&!o.userData.selection)o=o.parent;return {selection:o?.userData.selection as Selection|undefined,sprite:o instanceof THREE.Sprite}}).filter(x=>x.selection);const first=hits.find(h=>h.sprite&&h.selection?.type==='device')??(glass?hits.find(h=>h.selection?.type==='device'):undefined)??hits[0];if(first?.selection)cb.current(first.selection)};renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointerup',up);resize();let raf=0;if(spin&&!matchMedia('(prefers-reduced-motion: reduce)').matches){orbit.autoRotate=true;orbit.autoRotateSpeed=.4;const step=()=>{orbit.update();raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)}return()=>{if(raf)cancelAnimationFrame(raf);updateStates.current=null;ro.disconnect();orbit.dispose();renderer.domElement.removeEventListener('pointerdown',down);renderer.domElement.removeEventListener('pointerup',up);scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Line){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)m.dispose()}if(o instanceof THREE.Sprite){o.material.map?.dispose();o.material.dispose()}});renderer.dispose();renderer.domElement.remove()};
},[project,floor,dark,selection,fullWalls,resetToken,glass,quality,spin,immersive,modeFilter,viewAngle,navigation,showLabels,modelTypes]);
useEffect(()=>updateStates.current?.(states),[states]);
return <div className="scene" ref={host} role="img" aria-label="可旋转的三维户型">{error&&<div className="scene-error">{error}</div>}</div>}
