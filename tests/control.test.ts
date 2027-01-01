import {test} from 'node:test';import assert from 'node:assert/strict';
import {validateControl,ControlError,controlRules} from '../server/control-policy.ts';
import {createApp} from '../server/index.ts';import {emptyProject,boundEntities} from '../shared/project.ts';import {startMockHA,login,ORIGIN} from './mock-ha.ts';
const attributes:Record<string,Record<string,unknown>>={
 light:{supported_color_modes:['rgb','color_temp'],min_color_temp_kelvin:2200,max_color_temp_kelvin:6500},
 switch:{},cover:{device_class:'curtain',supported_features:255},climate:{supported_features:9,hvac_modes:['off','cool','heat'],fan_modes:['low','high'],min_temp:16,max_temp:30},fan:{supported_features:9,preset_modes:['sleep','normal']},media_player:{supported_features:32767,source_list:['HDMI','Bluetooth']},scene:{},button:{},vacuum:{supported_features:8192|4|8|16},humidifier:{min_humidity:30,max_humidity:70}
};
const params:Record<string,Record<string,unknown>>={set_cover_position:{position:50},set_cover_tilt_position:{tilt_position:40},set_temperature:{temperature:24},set_hvac_mode:{hvac_mode:'cool'},set_fan_mode:{fan_mode:'low'},set_percentage:{percentage:60},set_preset_mode:{preset_mode:'sleep'},volume_set:{volume_level:.5},select_source:{source:'HDMI'},set_humidity:{humidity:45}};
test('All supported HA controls validate exact domain/service/payload using fixture capabilities',()=>{
 for(const [domain,actions] of Object.entries(controlRules))for(const action of Object.keys(actions)){
  const payload=params[action]??{},state={state:domain==='scene'||domain==='button'?'unknown':'on',attributes:attributes[domain]};const cmd=validateControl(domain+'.test',action,payload,state);
  assert.deepEqual(cmd,{domain,service:action,service_data:{...payload,entity_id:domain+'.test'}});
 }
 for(const [domain,action,data] of [
 ['light','turn_on',{brightness_pct:101}],['light','turn_on',{rgb_color:[255,-1,1]}],['light','turn_on',{brightness:'255'}],['light','turn_on',{brightness:30,brightness_pct:30}],['light','turn_on',{color_temp_kelvin:9000}],['light','turn_off',{brightness_pct:20}],['cover','set_cover_position',{position:-1}],['cover','set_cover_tilt_position',{tilt_position:101}],['climate','set_temperature',{temperature:500}],['climate','set_hvac_mode',{hvac_mode:'bad'}],['climate','set_fan_mode',{fan_mode:'turbo'}],['fan','set_percentage',{percentage:100.1}],['fan','set_preset_mode',{preset_mode:'bad'}],['media_player','volume_set',{volume_level:1.1}],['media_player','select_source',{source:'bogus'}],['humidifier','set_humidity',{humidity:80}],['scene','turn_on',{entity_id:'scene.private'}],['button','press',{data:'bad'}],['vacuum','start',{command:'arbitrary'}],['switch','toggle',{domain:'lock'}]
 ] as const){assert.throws(()=>validateControl(domain+'.test',action,data,{state:'on',attributes:attributes[domain]}),ControlError)}
 assert.throws(()=>validateControl('cover.test','open_cover',{}, {state:'closed',attributes:{supported_features:2}}),/support/);
 assert.throws(()=>validateControl('cover.test','open_cover',{}, {state:'closed',attributes:{device_class:'garage',supported_features:1}}),/not controllable/);
 assert.throws(()=>validateControl('light.test','turn_on',{brightness_pct:8}, {state:'off',attributes:{supported_color_modes:['onoff']}}),/not supported/);
 for(const id of ['lock.example','alarm_control_panel.example','siren.example','valve.example'])assert.throws(()=>validateControl(id,'turn_on',{}, {state:'off'}),/not allowed/);
 assert.throws(()=>validateControl('light.test','turn_on',{brightness_pct:101},undefined,false),(e:unknown)=>e instanceof ControlError&&e.statusCode===400);
 assert.throws(()=>validateControl('light.test','turn_on',{},undefined,false),(e:unknown)=>e instanceof ControlError&&e.statusCode===503);
 assert.throws(()=>validateControl('light.test','turn_on',{}, {state:'unavailable'}),(e:unknown)=>e instanceof ControlError&&e.statusCode===409);
});
test('Anonymous room controls and scenes are published-only; catalog merges registry-free weather and scene entities',async()=>{
 const states=[...Object.entries(attributes).map(([domain,a])=>({entity_id:domain+'.test',state:['button','scene'].includes(domain)?'unknown':'on',attributes:a})),{entity_id:'weather.fixture',state:'sunny',attributes:{temperature:22,temperature_unit:'°C'}},{entity_id:'sensor.private',state:'99',attributes:{device_class:'temperature'}}];
 const mock=await startMockHA({states,result:m=>m.type==='config/entity_registry/list'?[]:undefined});
 const {app,ha}=await createApp({dataPath:':memory:',haUrl:mock.url,haToken:'runtime-token',publicBaseUrl:ORIGIN});
 try{for(let i=0;i<100&&ha.snapshot().states.length<states.length;i++)await new Promise(r=>setTimeout(r,10));
  const admin=await login(app);const headers={cookie:admin.cookie,origin:ORIGIN};
  assert.equal((await app.inject({url:'/api/catalog'})).statusCode,401);
  const catalog=(await app.inject({url:'/api/catalog',headers})).json().entities;
  assert.ok(catalog.some((e:any)=>e.entity_id==='weather.fixture'));assert.ok(catalog.some((e:any)=>e.entity_id==='scene.test'));
  const p=emptyProject();p.floors[0].rooms.push({id:'fixtureRoom',name:'Synthetic room',polygon:[[0,0],[4,0],[4,4],[0,4]],bindings:{controls:Object.keys(attributes).filter(d=>d!=='scene').map(d=>({entityId:d+'.test'}))}});p.dashboardWidgets=[{id:'scene-widget',entityId:'scene.test'}];
  assert.equal(boundEntities(p).size,Object.keys(attributes).length);
  await app.inject({method:'PUT',url:'/api/project',headers,payload:{project:p,expectedRevision:0}});
  const control=(entityId:string,action:string,data:Record<string,unknown>={},origin=ORIGIN)=>app.inject({method:'POST',url:'/api/control',headers:{origin},payload:{entityId,action,data}});
  assert.equal((await control('scene.test','turn_on')).statusCode,403);
  await app.inject({method:'POST',url:'/api/publish',headers,payload:{expectedRevision:1}});
  for(const [domain,actions] of Object.entries(controlRules))for(const action of Object.keys(actions)){const data=params[action]??{};const reply=await control(domain+'.test',action,data);assert.equal(reply.statusCode,200,domain+'.'+action+' '+reply.body);}
  const callCount=mock.calls.length;assert.equal((await control('scene.test','turn_on',{},'https://wrong.invalid')).statusCode,403);
  assert.equal((await control('scene.unbound','turn_on')).statusCode,403);assert.equal((await control('cover.test','set_cover_position',{position:Infinity})).statusCode,400);assert.equal(mock.calls.length,callCount);
  const publicStates=(await app.inject({url:'/api/states'})).json().states;assert.equal(publicStates.length,Object.keys(attributes).length);assert.ok(!publicStates.some((s:any)=>s.entity_id==='sensor.private'));
 }finally{await app.close();await mock.close()}
});
