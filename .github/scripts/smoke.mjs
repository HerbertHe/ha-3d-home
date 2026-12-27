import assert from 'node:assert/strict';

const base = process.env.SMOKE_URL ?? 'http://127.0.0.1:8099';
const { HA_URL, MCP_TOKEN } = process.env;
assert.ok(HA_URL && MCP_TOKEN, 'CI synthetic HA and MCP token required');

async function req(path, opts = {}) {
  return fetch(new URL(path, base), { ...opts, signal: AbortSignal.timeout(15000) });
}
let ready = false;
for (let i = 0; i < 60; i++) {
  try {
    const res = await req('/api/health');
    if (res.ok && (await res.json()).ok) {
      ready = true;
      break;
    }
  } catch { /* server still starting */ }
  await new Promise(resolve => setTimeout(resolve, 1000));
}
assert.ok(ready, 'container did not become healthy');
assert.equal((await (await req('/api/meta')).json()).publicBaseUrl, process.env.PUBLIC_BASE_URL ?? null);
for (const path of ['/home', '/editor']) {
  const res = await req(path);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /text\/html/i);
  const html = await res.text();
  assert.match(html, /<html/i);
  for (const asset of html.matchAll(/(?:src|href)=['"](\/assets\/[^'"]+)['"]/g)) {
    const body = await req(asset[1]);
    assert.equal(body.status, 200, 'built asset must be served: ' + asset[1]);
    assert.doesNotMatch(body.headers.get('content-type') ?? '', /text\/html/i, 'asset must not resolve to the SPA fallback');
  }
}
assert.equal((await req('/api/project')).status, 401);
assert.equal((await req('/api/catalog')).status, 401);
assert.equal((await req('/api/home')).status, 200);
assert.equal((await (await req('/api/home')).json()).project, null);
assert.equal((await (await req('/api/session')).json()).authenticated, false);
assert.equal((await req('/api/publish', {method:'POST',headers:{origin:base,'content-type':'application/json'},body:'{"expectedRevision":0}'})).status,401);
assert.equal((await req('/mcp', { method: 'POST', headers: {'content-type':'application/json'}, body:'{}' })).status, 401);

async function login(nonAdmin = false) {
  const start = await req('/api/auth/login',{redirect:'manual'});
  assert.equal(start.status,302);
  const pendingCookie = start.headers.get('set-cookie');
  assert.match(pendingCookie ?? '', /HttpOnly/i);
  assert.match(pendingCookie ?? '', /SameSite=Lax/i);
  const auth = new URL(start.headers.get('location'));
  assert.equal(auth.origin,HA_URL);
  assert.equal(auth.searchParams.get('code_challenge_method'),'S256');
  if(nonAdmin) auth.searchParams.set('fixture','nonadmin');
  const consent = await fetch(auth,{redirect:'manual',signal:AbortSignal.timeout(15000)});
  assert.equal(consent.status,302);
  const callback = new URL(consent.headers.get('location'));
  assert.equal(callback.origin,base);
  const end = await req(callback.pathname+callback.search,{redirect:'manual',headers:{cookie:pendingCookie.split(';',1)[0]}});
  assert.equal(end.status,303);
  const location = end.headers.get('location');
  const cookies = end.headers.getSetCookie();
  if(nonAdmin){
    assert.match(location,/authError=not_admin/);
    assert.ok(!cookies.some(cookie=>cookie.startsWith('ha3d_session=')));
    return;
  }
  assert.equal(location,'/editor');
  const session = cookies.find(cookie=>cookie.startsWith('ha3d_session='));
  assert.match(session ?? '',/HttpOnly/i);
  assert.match(session ?? '',/SameSite=Strict/i);
  return session.split(';',1)[0];
}
await login(true);
const admin = await login();
const adminHeaders = {cookie:admin,origin:base,'content-type':'application/json'};
assert.equal((await (await req('/api/session',{headers:{cookie:admin}})).json()).role,'admin');
let connected=false;
for(let i=0;i<30;i++){
  if((await (await req('/api/health')).json()).haConnected){connected=true;break;}
  await new Promise(r=>setTimeout(r,1000));
}
assert.ok(connected,'synthetic HA must connect');
const catalog=await req('/api/catalog',{headers:{cookie:admin}});
assert.equal(catalog.status,200);
assert.ok((await catalog.json()).entities.some(item=>item.entity_id==='light.example'));
const draftRes=await req('/api/project',{headers:{cookie:admin}});
assert.equal(draftRes.status,200);
const draft=await draftRes.json();
const floor=draft.project.floors[0];
floor.rooms.push({id:'room_ci',name:'Synthetic room',polygon:[[0,0],[4,0],[4,3],[0,3]],floorMaterialId:'floor'});
floor.devices.push({id:'light_ci',floorId:floor.id,roomId:'room_ci',kind:'light',entityId:'light.example',modelId:'light.ceiling',position:[2,2.9,1.5],rotation:[0,0,0],scale:[1,1,1]});
const save=await req('/api/project',{method:'PUT',headers:adminHeaders,body:JSON.stringify({project:draft.project,expectedRevision:draft.revision})});
assert.equal(save.status,200,await save.clone().text());
const saved=await save.json();
assert.equal((await (await req('/api/home')).json()).project,null,'draft must not be anonymously visible');
assert.equal((await req('/api/publish',{method:'POST',headers:{...adminHeaders,origin:'https://wrong.invalid'},body:JSON.stringify({expectedRevision:saved.revision})})).status,403);
const publish=await req('/api/publish',{method:'POST',headers:adminHeaders,body:JSON.stringify({expectedRevision:saved.revision})});
assert.equal(publish.status,200,await publish.clone().text());
assert.equal((await (await req('/api/home')).json()).revision,saved.revision);
const states=await (await req('/api/states')).json();
assert.ok(states.states.some(item=>item.entity_id==='light.example'));
assert.ok(!states.states.some(item=>item.entity_id==='sensor.unbound_private'));
assert.doesNotMatch(JSON.stringify(states),/not-to-be-exposed/);
const control=(entityId,origin)=>req('/api/control',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({entityId,action:'turn_on'})});
assert.equal((await control('light.example','https://wrong.invalid')).status,403);
assert.equal((await control('light.never_bound',base)).status,403);
assert.equal((await control('light.example',base)).status,200);
assert.equal((await req('/api/project')).status,401);
assert.equal((await req('/api/logout',{method:'POST',headers:{cookie:admin,origin:base}})).status,200);
assert.equal((await req('/api/project',{headers:{cookie:admin}})).status,401);
assert.equal((await req('/api/home')).status,200);

const headers = {'authorization':'Bearer '+MCP_TOKEN, 'content-type':'application/json', 'accept':'application/json, text/event-stream'};
async function rpc(id,method,params) {
  const res = await req('/mcp', {method:'POST', headers, body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.equal(payload.id,id);
  assert.ok(!payload.error, JSON.stringify(payload.error ?? ''));
  return payload.result;
}
const handshake = await rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'ha3d-ci',version:'1.0'}});
headers['mcp-protocol-version'] = handshake.protocolVersion;
const result = await rpc(2,'tools/list',{});
assert.ok(result.tools.some(tool => tool.name === 'get_project'), 'MCP tools/list missing get_project');
const project = await rpc(3,'tools/call',{name:'get_project',arguments:{}});
assert.ok(!project.isError && project.content.length > 0, 'MCP get_project failed');
assert.ok(!result.tools.some(tool => tool.name === 'publish' || tool.name === 'control'), 'MCP must not publish or control live devices');

console.log('Smoke passed: HTTP, SPA, mock HA OAuth (admin/nonadmin), anonymous published state/control, origin and binding guards, MCP handshake/list/read.');
