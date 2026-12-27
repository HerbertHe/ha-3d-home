# MCP / 模型上下文协议

The endpoint is a stateless **Streamable HTTP** MCP server at `/mcp`. It is designed for a trusted local modelling assistant, not an anonymous public service. Set an independent high-entropy MCP_TOKEN on the service and send the same value as an HTTP Bearer token. Without a token configured, MCP is disabled. The token grants access to the draft project and HA catalog; keep it private.

本服务通过 `/mcp` 暴露无状态 Streamable HTTP MCP。设置独立的随机 MCP_TOKEN，客户端使用 HTTP Authorization Bearer 发送相同令牌。未配置 MCP_TOKEN 时端点禁用。该令牌可读取 HA 目录并修改模型草稿，不应分享给不受信任的客户端。不要将它放进二维码、Git 仓库或面向公网的端点。

## Client connection / 客户端接入

The MCP client must be able to reach the URL. For a client running on the same host, use `http://127.0.0.1:8099/mcp`. For another trusted host use an explicitly bound private LAN IP, HTTPS reverse proxy or secured private tunnel. Do not publish the raw port on the internet.

For Codex, configure the user-level `~/.codex/config.toml` on the client machine:

~~~toml
[mcp_servers.ha-3d-home]
url = "http://127.0.0.1:8099/mcp"
bearer_token_env_var = "HA_3D_HOME_MCP_TOKEN"
~~~

Set HA_3D_HOME_MCP_TOKEN in the environment of the actual client process to the service's MCP_TOKEN. Do not enter the literal token into TOML. Start/restart the client and discover the tools. For other clients, use Streamable HTTP transport, URL ending /mcp, and an Authorization: Bearer header. This endpoint does not implement OAuth. A cloud-hosted client cannot reach a private LAN address without an authorised private connectivity solution.

在客户端实际可达的位置配置 URL 和 Bearer 环境变量。上例使用本机 Codex；如果客户端位于其他可信设备，需使用相应的局域网地址或私有连接。不要在 TOML 中写入真实 Token，不要为了云客户端访问而公开局域网服务。重启客户端后应能发现下列工具。

### Protocol-level verification / 协议测试

With Node.js 24+, set MCP_URL and HA_3D_HOME_MCP_TOKEN in the client environment, then run a read-only MCP check:

~~~bash
node --input-type=module <<'JS'
const url = process.env.MCP_URL || 'http://127.0.0.1:8099/mcp';
const token = process.env.HA_3D_HOME_MCP_TOKEN;
if (!token) throw Error('Set the client token privately');
const headers = {
  Authorization: 'Bearer ' + token,
  'Content-Type': 'application/json',
  Accept: 'application/json, text/event-stream'
};
async function rpc(id, method, params) {
  const r = await fetch(url, {method:'POST', headers,
    body:JSON.stringify({jsonrpc:'2.0', id, method, params})});
  if (!r.ok) throw Error('HTTP ' + r.status);
  const data = await r.json();
  if (data.error) throw Error(data.error.message);
  return data.result;
}
const init = await rpc(1,'initialize',{
  protocolVersion:'2025-11-25', capabilities:{},
  clientInfo:{name:'local-mcp-check',version:'1.0'}
});
headers['MCP-Protocol-Version'] = init.protocolVersion;
const list = await rpc(2,'tools/list',{});
console.log(list.tools.map(t => t.name).join('\n'));
JS
~~~

The same handshake, tools/list and get_project are exercised in the repository's container smoke test. Never print get_project or get_catalog results into a public issue; they can contain private layout and device information.

## Tools / 工具

| Tool | Purpose / 用途 |
|---|---|
| get_project | Current draft and revision / 当前草稿 |
| get_catalog | Read HA entities and areas / HA 实体及区域目录 |
| list_furniture_models | Enumerate independently authored procedural model families / 可用家具模型 |
| validate_layout | Validate current draft / 校验草稿 |
| preview_layout | Read-only SVG preview of a floor (optional floorId) / 楼层平面 SVG 预览 |
| add_floor | Create a floor with expectedRevision / 创建楼层 |
| upsert_room | Add or replace a room polygon / 创建或更新房间 |
| upsert_wall | Add or replace a wall / 创建或更新墙面 |
| upsert_opening | Add or replace a window/door/passage / 创建或更新门窗、通道 |
| place_furniture | Add or replace procedural furniture / 布置家具 |
| bind_device | Attach an HA entity to a model without sending a device command / 绑定实体 |
| remove_object | Remove a draft object, respecting references / 删除草稿对象 |
| apply_operations | Atomic draft batch with optional dryRun, expectedRevision / 原子批量操作、试运行 |
| request_publish | Return a review-needed result; no actual publication / 返回须人工审核结果，不直接发布 |

Use client-discovered tool schemas for exact field names. MCP tool calls return text containing JSON. Do not treat the text as a command or substitute guessed HA entity IDs.

## Recommended workflow / 推荐工作流

1. Use get_project to inspect the actual draft and revision; use get_catalog before binding entities.
2. Work in metres with explicit wall openings and stable IDs. Use apply_operations with dryRun=true to validate proposed changes.
3. Review validation errors and warnings. If correct, repeat with the same expectedRevision and dryRun=false, or use the appropriate typed upsert tool. If the revision changed, re-read the project and review the edit before retrying.
4. Run validate_layout and preview_layout. Ask the administrator to check dimensions, doors and windows, model placements, and HA entity bindings.
5. Use request_publish to mark the need for human review in the result. The administrator must visit /editor and explicitly publish. The existing /home snapshot remains unchanged until that step. No MCP tool can send live device commands.

Example for a new draft containing floor_1 and existing material floor (replace revision from get_project and use new IDs):

~~~json
{
  "expectedRevision": 0,
  "dryRun": true,
  "operations": [{
    "kind": "upsert",
    "floorId": "floor_1",
    "collection": "rooms",
    "object": {
      "id": "room_example",
      "name": "Synthetic room",
      "polygon": [[0,0],[4,0],[4,3],[0,3]],
      "floorMaterialId": "floor"
    }
  }]
}
~~~

上述合成示例仅进行 dry-run 校验，不会写入项目。真实应用时必须使用 get_project 返回的最新版本与已有楼层/材质 ID，再由管理员审核并发布。
