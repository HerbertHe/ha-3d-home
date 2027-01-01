import {test} from 'node:test';import assert from 'node:assert/strict';import {createApp} from '../server/index.ts';import {emptyProject} from '../shared/project.ts';import {startMockHA,login,ORIGIN} from './mock-ha.ts';
function sample(){const p=emptyProject();p.floors[0].rooms.push({id:'room',name:'Synthetic room',polygon:[[0,0],[3,0],[3,3],[0,3]]});p.dashboardWidgets.push({id:'weather-widget',entityId:'weather.synthetic'});return p;}
test('Weather endpoint: public daily forecast, published bindings only, no unsafe data',async()=>{
 const mock=await startMockHA({states:[{entity_id:'weather.synthetic',state:'sunny',attributes:{temperature:15,temperature_unit:'°C',humidity:45,pressure:1008,access_token:'not-exposed'}}],result:m=>m.type==='call_service'?{context:{},response:{'weather.synthetic':{forecast:[{datetime:'invalid',temperature:100},{datetime:'2027-01-01T00:00:00+00:00',temperature:15,templow:6,condition:'sunny',precipitation_probability:30,access_token:'never-expose',evil:'private'}, {datetime:'2027-01-02T00:00:00+00:00',temperature:17,templow:'bad',condition:'invalid-condition',precipitation_probability:101}, ...Array.from({length:9},(_,i)=>({datetime:'2027-01-'+String(i+3).padStart(2,'0')+'T00:00:00+00:00',temperature:16}))]},'weather.private':{forecast:[{datetime:'2027-01-01T00:00:00+00:00',temperature:999}]}}}:undefined});
 const {app,ha}=await createApp({dataPath:':memory:',haUrl:mock.url,haToken:'runtime-token',publicBaseUrl:ORIGIN});
 try{for(let i=0;i<100&&!ha.snapshot().states.length;i++)await new Promise(r=>setTimeout(r,10));assert.equal(ha.connected,true);const admin=await login(app);const headers={cookie:admin.cookie,origin:ORIGIN};const p=sample();assert.equal((await app.inject({method:'PUT',url:'/api/project',headers,payload:{project:p,expectedRevision:0}})).statusCode,200);assert.equal((await app.inject({url:'/api/weather?entity_id=weather.synthetic'})).statusCode,403);assert.equal(mock.calls.length,0);
 assert.equal((await app.inject({method:'POST',url:'/api/publish',headers,payload:{expectedRevision:1}})).statusCode,200);assert.equal((await app.inject({url:'/api/weather?entity_id=light.invalid'})).statusCode,400);assert.equal((await app.inject({url:'/api/weather?entity_id=weather.private'})).statusCode,403);
 for(const requestHeaders of [{},headers]){const result=await app.inject({url:'/api/weather?entity_id=weather.synthetic',headers:requestHeaders});assert.equal(result.statusCode,200);const forecast=result.json().forecast;assert.equal(forecast.length,7);assert.deepEqual(forecast[0],{datetime:'2027-01-01T00:00:00+00:00',temperature:15,templow:6,condition:'sunny',precipitation_probability:30});assert.deepEqual(forecast[1],{datetime:'2027-01-02T00:00:00+00:00',temperature:17});assert.doesNotMatch(result.body,/never-expose|weather.private/);}
 assert.equal(mock.calls.length,1);assert.equal(mock.calls[0].domain,'weather');assert.equal(mock.calls[0].service,'get_forecasts');assert.deepEqual(mock.calls[0].target,{entity_id:'weather.synthetic'});assert.deepEqual(mock.calls[0].service_data,{type:'daily'});assert.equal(mock.calls[0].return_response,true);
 const state=await app.inject({url:'/api/states'});assert.equal(state.json().states[0].attributes.pressure,1008);assert.doesNotMatch(state.body,/not-exposed/);
 p.dashboardWidgets=[];await app.inject({method:'PUT',url:'/api/project',headers,payload:{project:p,expectedRevision:1}});await app.inject({method:'POST',url:'/api/publish',headers,payload:{expectedRevision:2}});assert.equal((await app.inject({url:'/api/weather?entity_id=weather.synthetic'})).statusCode,403);
 }finally{await app.close();await mock.close()}
});
test('Weather endpoint: HA runtime disconnected returns empty forecast',async()=>{
 const mock=await startMockHA();const {app}=await createApp({dataPath:':memory:',haUrl:mock.url,publicBaseUrl:ORIGIN});
 try{const admin=await login(app);const headers={cookie:admin.cookie,origin:ORIGIN};await app.inject({method:'PUT',url:'/api/project',headers,payload:{project:sample(),expectedRevision:0}});await app.inject({method:'POST',url:'/api/publish',headers,payload:{expectedRevision:1}});assert.deepEqual((await app.inject({url:'/api/weather?entity_id=weather.synthetic'})).json(),{forecast:[]});}finally{await app.close();await mock.close()}
});
test('Hourly forecast is real, bounded separately from daily, published-only and type validated',async()=>{
 const mock=await startMockHA({states:[{entity_id:'weather.synthetic',state:'sunny',attributes:{temperature:15,temperature_unit:'°C'}}],result:m=>m.type==='call_service'?{response:{'weather.synthetic':{forecast:Array.from({length:30},(_,i)=>({datetime:new Date(Date.UTC(2027,0,1,i)).toISOString(),temperature:15+i/10,private:'omit'}))}}}:undefined});
 const {app,ha}=await createApp({dataPath:':memory:',haUrl:mock.url,haToken:'runtime-token',publicBaseUrl:ORIGIN});
 try{for(let i=0;i<100&&!ha.snapshot().states.length;i++)await new Promise(r=>setTimeout(r,10));const admin=await login(app),headers={cookie:admin.cookie,origin:ORIGIN};await app.inject({method:'PUT',url:'/api/project',headers,payload:{project:sample(),expectedRevision:0}});await app.inject({method:'POST',url:'/api/publish',headers,payload:{expectedRevision:1}});
 const path='/api/weather?entity_id=weather.synthetic';
 assert.equal((await app.inject({url:path+'&type=unknown'})).statusCode,400);
 assert.equal((await app.inject({url:path})).json().forecast.length,7);
 const hourly=(await app.inject({url:path+'&type=hourly'}));assert.equal(hourly.statusCode,200);assert.equal(hourly.json().forecast.length,24);assert.doesNotMatch(hourly.body,/private|omit/);
 assert.equal(mock.calls.length,2);assert.deepEqual(mock.calls.map(c=>c.service_data.type),['daily','hourly']);
 await app.inject({url:path+'&type=hourly'});assert.equal(mock.calls.length,2);
 assert.equal((await app.inject({url:'/api/weather?entity_id=weather.private&type=hourly'})).statusCode,403);
 }finally{await app.close();await mock.close()}
});
