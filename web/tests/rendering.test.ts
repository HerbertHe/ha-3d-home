import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {createDeviceModel,deviceStyle,deviceStatus,devicePlacementHeight,lightColor} from '../src/deviceModels';
import {buildWallGeometry,wallJoins} from '../src/wallGeometry';
import type {Device,Wall,Opening} from '../src/types';
const device=(domain:string,modelId:string):Device=>({id:'d',floorId:'f',roomId:'r',kind:domain,entityId:domain+'.example',modelId,position:[0,1,0],rotation:[0,0,0],scale:[1,1,1]});
const fixtures=[['media_player','media_player.tv','tv'],['cover','cover.curtain','curtain'],['cover','cover.blind','blind'],['light','light.ceiling','light'],['climate','climate.split','climate'],['fan','fan.pedestal','fan'],['switch','switch.wall','switch'],['sensor','sensor.temperature','sensor'],['media_player','media_player.speaker','speaker'],['camera','camera.security','camera'],['vacuum','vacuum.robot','vacuum'],['humidifier','humidifier.purifier','purifier'],['lock','lock.door','lock'],['button','button.wall','button'],['unknown','device.hub','hub']] as const;
test('every supported 3D device category has a finite original physical model, not a sphere marker',()=>{
 for(const [domain,modelId,style] of fixtures){const d=device(domain,modelId);assert.equal(deviceStyle(d),style);for(const dark of [true,false]){const model=createDeviceModel(d,dark);assert.equal(model.style,style);assert.ok(model.meshCount>=2);model.update({state:'off'});const box=new THREE.Box3().setFromObject(model.group);assert.ok([...box.min,...box.max].every(Number.isFinite),style);assert.ok(box.getSize(new THREE.Vector3()).length()>.08,style);model.group.traverse(o=>{if(o instanceof THREE.Mesh)assert.notEqual(o.geometry.type,'SphereGeometry',style)})}}
});
test('device state changes only when authoritative state/position changes; unknown is distinct',()=>{
 const m=createDeviceModel(device('cover','cover.curtain'),false);
 assert.equal(m.update({state:'closed',attributes:{current_position:0}}),true);assert.equal(m.update({state:'closed',attributes:{current_position:0}}),false);
 const panels=m.group.children.filter(x=>x instanceof THREE.Group);assert.equal(panels.length,2);const closed=panels[0].scale.x;
 assert.equal(m.update({state:'open',attributes:{current_position:100}}),true);assert.ok(panels[0].scale.x<closed);
 m.update(undefined);assert.equal(deviceStatus(undefined).known,false);assert.equal(deviceStatus({state:'unavailable'}).active,false);assert.equal(deviceStatus({state:'on'}).active,true);
});
const wall=(id:string,start:[number,number],end:[number,number]):Wall=>({id,start,end,height:2.8,thickness:.2,materialId:'mat'});
const windowOpening:Opening={id:'window',wallId:'a',type:'window',offset:2,width:1,height:1,bottom:.8,hinge:'start',swing:'inward',doorStyle:'single',hasLeaf:true,windowOpening:'sliding',windowStyle:'standard'};
const door:Opening={...windowOpening,id:'door',type:'door',offset:3.7,width:.8,height:2.1,bottom:0};
test('two continuous perpendicular walls have mirrored mitres with no duplicated end caps',()=>{
 const a=wall('a',[0,0],[4,0]),b=wall('b',[0,0],[0,3]),ja=wallJoins(a,[a,b]),jb=wallJoins(b,[a,b]);
 assert.equal(ja.start.cap,false);assert.equal(jb.start.cap,false);assert.ok(Math.abs(ja.start.plus-.1)<1e-6);assert.ok(Math.abs(ja.start.minus+.1)<1e-6);
 assert.ok(Math.abs(jb.start.plus+.1)<1e-6);assert.ok(Math.abs(jb.start.minus-.1)<1e-6);
});
test('collinear joined walls omit the interior cap; T branch trims to the through-wall face',()=>{
 const a=wall('a',[0,0],[2,0]),b=wall('b',[2,0],[4,0]),t=wall('t',[2,0],[2,3]);const all=[a,b,t];
 assert.equal(wallJoins(a,all).end.cap,false);assert.equal(wallJoins(b,all).start.cap,false);const branch=wallJoins(t,all).start;assert.ok(Math.abs(branch.plus-.1)<1e-6);assert.ok(Math.abs(branch.minus-.1)<1e-6);assert.equal(branch.cap,false);
 const through=wall('through',[0,0],[4,0]);const branch2=wallJoins(t,[through,t]).start;assert.ok(Math.abs(branch2.plus-.1)<1e-6);assert.equal(branch2.cap,false);
});
test('wall surface has genuine window and door holes and no spurious internal partition faces',()=>{
 const a=wall('a',[0,0],[5,0]),built=buildWallGeometry(a,[windowOpening,door],2.8,wallJoins(a,[a]));
 const mesh=new THREE.Mesh(built.mesh,new THREE.MeshBasicMaterial({side:THREE.FrontSide}));mesh.updateMatrixWorld(true);
 const hit=(x:number,y:number)=>new THREE.Raycaster(new THREE.Vector3(x,y,3),new THREE.Vector3(0,0,-1)).intersectObject(mesh).length;
 assert.equal(hit(2,1.3),0,'window aperture');assert.equal(hit(3.7,1.3),0,'door aperture');assert.ok(hit(2,.4)>0,'window sill wall');assert.ok(hit(3.7,2.5)>0,'door lintel');assert.ok(hit(.5,1)>0,'plain solid wall');
 assert.ok(built.mesh.getAttribute('position').count>0);
 const low=buildWallGeometry(a,[windowOpening,door],.75,wallJoins(a,[a],.75,true));assert.equal(low.holes.length,1,'low-wall window starts above cut, door still open');
});

test('domain inference resists misleading entity names; explicit visual override does not change binding',()=>{
 const d=device('sensor','generic');d.entityId='sensor.light_level';assert.equal(deviceStyle(d),'sensor');
 const tv=device('media_player','auto');tv.name='客厅电视';assert.equal(deviceStyle(tv),'tv');
 tv.modelId='visual.speaker';assert.equal(deviceStyle(tv),'speaker');assert.equal(tv.entityId,'media_player.example');
 assert.ok(Math.abs(devicePlacementHeight('light',2.8)-2.68)<1e-9);assert.ok(devicePlacementHeight('vacuum',2.8)<.1);assert.ok(devicePlacementHeight('curtain',2.8)>2.5);
});

test('HA classes identify ambiguous TVs and shades; RGB and independent tilt update geometry',()=>{
 const tv=device('media_player','auto');assert.equal(deviceStyle(tv,{state:'off',attributes:{device_class:'tv'}}),'tv');assert.equal(createDeviceModel(tv,false,{state:'off',attributes:{device_class:'tv'}}).style,'tv');
 const b=device('cover','auto');assert.equal(deviceStyle(b,{state:'open',attributes:{device_class:'shade'}}),'blind');
 const model=createDeviceModel(b,false,{state:'open',attributes:{device_class:'shade'}});model.update({state:'open',attributes:{current_position:50,current_tilt_position:0}});const panel=model.group.children.find(x=>x instanceof THREE.Group)!;const slat=panel.children[0];assert.equal(slat.rotation.x,0);const travel=panel.scale.y;
 assert.equal(model.update({state:'open',attributes:{current_position:50,current_tilt_position:80}}),true);assert.ok(slat.rotation.x>1);assert.equal(panel.scale.y,travel);assert.equal(model.update({state:'open',attributes:{current_position:50,current_tilt_position:80}}),false);
 const lamp=createDeviceModel(device('light','auto'),false);assert.equal(lightColor({state:'on',attributes:{rgb_color:[255,20,10]}}),'#ff140a');assert.equal(lightColor({state:'on',attributes:{rgb_color:[-1,2,3]}}),'#fff2ce');lamp.update({state:'on',attributes:{brightness:255,rgb_color:[0,100,255]}});assert.ok(lamp.group.children.some(m=>m instanceof THREE.Mesh&&m.material instanceof THREE.MeshStandardMaterial&&m.material.emissive.getHexString()==='0064ff'));
 assert.equal(lamp.update({state:'on',attributes:{brightness:255,rgb_color:[250,23,100]}}),true);
});
