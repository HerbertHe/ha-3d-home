import test from 'node:test';import assert from 'node:assert/strict';
import {inside,wallProjection,rectangle,bounds,snap,roomLabelPoint,centroid,len} from '../src/geometry';
import {demoProject} from '../src/demo';
import {validateProject} from '../../shared/project.ts';
test('synthetic demo has no real device bindings and validates',()=>{const p=demoProject(),v=validateProject(p);assert.equal(v.valid,true,v.errors.join(';'));assert.equal(p.floors.flatMap(f=>f.devices).length,0);assert.equal(p.dashboardWidgets.length,0);assert.equal(p.floors[0].rooms.length,4)});
test('polygon membership and rectangle normalizes dragging direction',()=>{const r=rectangle([4,3],[1,1]);assert.equal(inside([1.5,2],r),true);assert.equal(inside([.1,1],r),false);assert.deepEqual(r,[[1,1],[4,1],[4,3],[1,3]])});
test('wall projection clamps door position and reports true length',()=>{const w=demoProject().floors[0].walls[0];const h=wallProjection(w,[4,1]);assert.equal(h.offset,4);assert.equal(h.distance,1);assert.equal(h.length,8);assert.deepEqual(wallProjection(w,[-4,2]).point,[0,0]);assert.equal(snap(.26),.3)});
test('demo model has finite bounds',()=>{assert.deepEqual(bounds(demoProject().floors[0]),{x:0,z:0,w:8,d:7})});

test('room label moves away from a central device and furniture without leaving the room',()=>{
 const f=demoProject().floors[0],r=f.rooms[0],c=centroid(r);
 f.devices.push({id:'demo_device',floorId:f.id,roomId:r.id,kind:'light',entityId:'light.synthetic',modelId:'light',position:[c[0],1,c[1]],rotation:[0,0,0],scale:[1,1,1]});
 const label=roomLabelPoint(r,f);assert.equal(inside(label,r.polygon),true);assert.ok(len(label,c)>.4);
});
