import {test} from 'node:test';import assert from 'node:assert/strict';
import {emptyProject,boundEntities,validateProject} from '../../shared/project.ts';import {dashboardKind,roomCandidates,climateMetrics,allEntries} from '../src/dashboardModel';
test('Dashboard picks only visible supported entities and room suggestions omit sensitive/config controls',()=>{
 const entities=[{entity_id:'weather.fixture',name:'Weather'},{entity_id:'scene.fixture',name:'Scene'},{entity_id:'sensor.temp',area_id:'a',attributes:{device_class:'temperature'}},{entity_id:'light.fixture',area_id:'a',name:'Light'},{entity_id:'switch.configuration',area_id:'a'},{entity_id:'cover.gate',area_id:'a',attributes:{device_class:'gate'}},{entity_id:'lock.front',area_id:'a'},{entity_id:'person.private',area_id:'a'},{entity_id:'light.hidden',area_id:'a',hidden_by:'user'},{entity_id:'light.disabled',area_id:'a',disabled_by:'user'},{entity_id:'sensor.diag',area_id:'a',entity_category:'diagnostic',attributes:{device_class:'temperature'}},{entity_id:'light.other',area_id:'b'},{entity_id:'light.already',area_id:'a'}];
 assert.equal(dashboardKind(entities[0]),'weather');assert.equal(dashboardKind(entities[1]),'scene');
 const p=emptyProject(),room={id:'r',name:'room',haAreaId:'a',polygon:[[0,0],[3,0],[3,3],[0,3]] as [number,number][]};p.floors[0].rooms.push(room);
 assert.deepEqual(roomCandidates(room,entities,['light.already']).map(e=>e.entity_id).sort(),['light.fixture','sensor.temp']);
 assert.equal(dashboardKind(entities[5]),undefined);assert.equal(dashboardKind(entities[6]),undefined);
});
test('Environment summaries use only explicit bindings and genuine numeric classified values',()=>{
 const p=emptyProject();p.floors[0].rooms.push({id:'r',name:'room',polygon:[[0,0],[3,0],[3,3]],bindings:{controls:[{entityId:'sensor.temp',name:'Room temperature'}]}});p.dashboardWidgets=[{id:'w',entityId:'weather.fixture'},{id:'s',entityId:'scene.fixture'}];
 assert.equal(validateProject(p).valid,true);assert.equal(boundEntities(p).has('sensor.temp'),true);
 const entries=allEntries(p);const metrics=climateMetrics(entries,{'sensor.temp':{state:'20.5',attributes:{device_class:'temperature',unit_of_measurement:'°C'}},'sensor.unbound':{state:'36',attributes:{device_class:'temperature'}},'weather.fixture':{state:'sunny',attributes:{temperature:12}}});
 assert.deepEqual(metrics,[{entityId:'sensor.temp',name:'Room temperature',value:20.5,unit:'°C',kind:'temperature'}]);
 assert.deepEqual(climateMetrics(entries,{'sensor.temp':{state:'unknown',attributes:{device_class:'temperature'}}}),[]);
});
