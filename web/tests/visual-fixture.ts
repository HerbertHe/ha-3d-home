// Isolated, synthetic visual regression fixture only. Never reads HA_URL,
// HA_TOKEN, or real projects. Run from repo root after npm run build:
// node --import tsx web/tests/visual-fixture.ts
import {createApp} from '../../server/index.ts';
import {Store} from '../../server/store.ts';
import {startMockHA} from '../../tests/mock-ha.ts';
import {demoProject} from '../src/demo';
import type {Device,Floor,HAState} from '../src/types';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {deviceStyleLabels,type DeviceStyle} from '../src/deviceModels';
const p=demoProject(),home=p.floors[0];p.name='示例住宅 · 合成数据';
const state=(id:string,name:string,s:string,attributes:Record<string,unknown>={}):HAState=>({entity_id:id,state:s,attributes:{friendly_name:name,...attributes}});
const devices:Device[]=[
 {id:'demo_tv',floorId:home.id,roomId:'r1',kind:'media_player',entityId:'media_player.visual_tv',modelId:'media_player.tv',position:[1.7,1.3,3.65],rotation:[0,Math.PI,0],scale:[2.4,2.4,1],name:'客厅电视'},
 {id:'demo_curtain',floorId:home.id,roomId:'r1',kind:'cover',entityId:'cover.visual_curtain',modelId:'cover.curtain',position:[2.6,2.62,.16],rotation:[0,0,0],scale:[2.6,2.65,1],name:'客厅窗帘'},
 {id:'demo_light',floorId:home.id,roomId:'r2',kind:'light',entityId:'light.visual_ceiling',modelId:'light.ceiling',position:[6.5,2.63,2],rotation:[0,0,0],scale:[1.5,1.5,1.5],name:'餐厅灯'},
 {id:'demo_climate',floorId:home.id,roomId:'r3',kind:'climate',entityId:'climate.visual_ac',modelId:'climate.split',position:[2.2,2.33,6.85],rotation:[0,Math.PI,0],scale:[1.2,1.2,1.2],name:'卧室空调'},
 {id:'demo_sensor',floorId:home.id,roomId:'r4',kind:'sensor',entityId:'sensor.visual_temperature',modelId:'sensor.temperature',position:[6.1,1.2,5.25],rotation:[0,0,0],scale:[1.5,1.5,1.5],name:'温度传感器'},
 {id:'demo_vacuum',floorId:home.id,roomId:'r4',kind:'vacuum',entityId:'vacuum.visual_robot',modelId:'vacuum.robot',position:[5.2,.12,6.1],rotation:[0,0,0],scale:[1.4,1.4,1.4],name:'扫地机器人'},
];
home.devices=devices;home.furniture=home.furniture.filter(f=>f.kind!=='tv');
const states=[state('media_player.visual_tv','客厅电视','playing',{supported_features:16384|4,volume_level:.35}),state('cover.visual_curtain','客厅窗帘','open',{supported_features:15,current_position:65}),state('light.visual_ceiling','餐厅灯','on',{supported_color_modes:['brightness'],brightness:160}),state('climate.visual_ac','卧室空调','cool',{hvac_modes:['cool','heat','off'],temperature:24}),state('sensor.visual_temperature','温度传感器','23',{device_class:'temperature',unit_of_measurement:'°C'}),state('vacuum.visual_robot','扫地机器人','docked',{supported_features:8192|16|8|4}),state('weather.visual_weather','示例天气','partlycloudy',{temperature:23,humidity:54,temperature_unit:'°C',pressure:1016,pressure_unit:'hPa',wind_speed:12,wind_speed_unit:'km/h',visibility:15,visibility_unit:'km'}),state('scene.visual_evening','晚间场景','2026-12-27T10:00:00Z')];
p.dashboardWidgets=[{id:'widget_weather',entityId:'weather.visual_weather'},{id:'widget_scene',entityId:'scene.visual_evening'}];
const kinds:[DeviceStyle,string][]=[['tv','media_player'],['curtain','cover'],['blind','cover'],['light','light'],['climate','climate'],['fan','fan'],['switch','switch'],['sensor','sensor'],['speaker','media_player'],['camera','camera'],['vacuum','vacuum'],['purifier','humidifier'],['lock','lock'],['button','button'],['hub','sensor']];
const gallery:Floor={id:'gallery',name:'设备模型展览',level:1,height:3,rooms:[{id:'gallery_room',name:'原创设备模型',polygon:[[0,0],[14,0],[14,9],[0,9]],floorMaterialId:'oak'}],walls:[],openings:[],furniture:[],devices:kinds.map(([style,domain],i)=>{const x=1.4+(i%5)*2.8,z=1.5+Math.floor(i/5)*3,id=domain+'.gallery_'+style,y=style==='curtain'||style==='blind'?2.4:style==='vacuum'?.2:style==='fan'?1:style==='light'?1.8:1.05,scale:[number,number,number]=style==='curtain'||style==='blind'?[1.8,1.8,1.8]:style==='tv'?[2.8,2.8,2.8]:style==='climate'?[1.65,1.65,1.65]:[2.1,2.1,2.1];states.push(state(id,deviceStyleLabels[style],domain==='cover'?'open':domain==='media_player'?'playing':domain==='climate'?'cool':domain==='sensor'?'23':'on',domain==='cover'?{current_position:42,supported_features:15}:{}));return {id:'gallery_'+style,floorId:'gallery',roomId:'gallery_room',kind:domain,entityId:id,modelId:'visual.'+style,position:[x,y,z],rotation:[0,Math.PI/6,0],scale,name:deviceStyleLabels[style]}})};
p.floors.push(gallery);if(process.argv.includes('--gallery'))p.floors.reverse();const port=Number(process.argv.find(x=>x.startsWith('--port='))?.slice(7)??18099);
const fixture=await startMockHA({states,result:m=>m.domain==='weather'?{response:{'weather.visual_weather':{forecast:m.service_data?.type==='hourly'?Array.from({length:24},(_,i)=>({datetime:new Date(Date.now()+i*3600000).toISOString(),temperature:Math.round(22+4*Math.sin(i/4)),condition:'partlycloudy'})):Array.from({length:7},(_,i)=>({datetime:new Date(Date.now()+i*86400000).toISOString(),temperature:25+i%2,templow:15+i%3,condition:['partlycloudy','sunny','cloudy','rainy'][i%4],precipitation_probability:[10,0,20,60][i%4]}))}}}:undefined});
const dir=mkdtempSync(join(tmpdir(),'ha3d-visual-')),dataPath=join(dir,'fixture.db');
const seed=new Store(dataPath);const saved=seed.save(p,0);seed.publish(saved.revision);seed.db.close();
const {app}=await createApp({dataPath,haUrl:fixture.url,haToken:'runtime-token',publicBaseUrl:'http://127.0.0.1:'+port});
await app.listen({host:'127.0.0.1',port});
console.log('Synthetic visual fixture only: http://127.0.0.1:'+port+'/home');
const stop=async()=>{await Promise.race([app.close(),new Promise(r=>setTimeout(r,1500))]);await Promise.race([fixture.close(),new Promise(r=>setTimeout(r,1500))]);rmSync(dir,{recursive:true,force:true});process.exit(0)};process.on('SIGINT',stop);process.on('SIGTERM',stop);
