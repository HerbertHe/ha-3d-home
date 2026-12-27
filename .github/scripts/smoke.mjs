import assert from 'node:assert/strict';

const base = process.env.SMOKE_URL ?? 'http://127.0.0.1:8099';
const { ADMIN_PASSWORD, CONTROLLER_PASSWORD, VIEWER_PASSWORD, MCP_TOKEN } = process.env;
assert.ok(ADMIN_PASSWORD && CONTROLLER_PASSWORD && VIEWER_PASSWORD && MCP_TOKEN, 'CI smoke credentials required');

async function req(path, opts = {}) {
  return fetch(new URL(path, base), { ...opts, signal: AbortSignal.timeout(8000) });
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
assert.equal((await req('/api/home')).status, 401);
assert.equal((await req('/mcp', { method: 'POST', headers: {'content-type':'application/json'}, body:'{}' })).status, 401);

async function login(password, role) {
  const res = await req('/api/login', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({password})});
  assert.equal(res.status, 200);
  assert.equal((await res.json()).role, role);
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie ?? '', /HttpOnly/i);
  assert.match(cookie ?? '', /SameSite=Strict/i);
  return cookie.split(';', 1)[0];
}
const admin = await login(ADMIN_PASSWORD, 'admin');
const controller = await login(CONTROLLER_PASSWORD, 'controller');
const viewer = await login(VIEWER_PASSWORD, 'viewer');
assert.equal((await req('/api/project', {headers:{cookie:admin}})).status, 200);
assert.equal((await req('/api/project', {headers:{cookie:viewer}})).status, 403);
assert.equal((await req('/api/project', {headers:{cookie:controller}})).status, 403);
assert.equal((await req('/api/home', {headers:{cookie:controller}})).status, 200);
assert.equal((await req('/api/home', {headers:{cookie:viewer}})).status, 200);
assert.equal((await req('/api/publish', {method:'POST', headers:{cookie:viewer,'content-type':'application/json'},body:'{"expectedRevision":0}'})).status, 403);
assert.equal((await req('/api/control', {method:'POST', headers:{cookie:viewer,'content-type':'application/json'},body:'{"entityId":"light.never_bound","action":"turn_on"}'})).status, 403);
assert.equal((await req('/api/control', {method:'POST', headers:{cookie:controller,'content-type':'application/json'},body:'{"entityId":"light.never_bound","action":"turn_on"}'})).status, 403);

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

console.log('Smoke passed: HTTP, SPA, access roles, published binding guard, MCP handshake/list/read.');
