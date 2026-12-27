# HTTP API / HTTP 接口

The API is same-origin; browser authorisation uses an HttpOnly session cookie. Service responses are JSON except the SSE stream. The server holds the Home Assistant access token. Do not send that token to frontend code.

接口与 UI 同源，使用 HttpOnly 会话 Cookie。除 SSE 流外均返回 JSON。HA Token 仅由后端持有。ADMIN_PASSWORD、CONTROLLER_PASSWORD 和 VIEWER_PASSWORD 分别授予管理员、控制者和只读观看者权限。

| Method and endpoint | Permission | Input / purpose |
|---|---|---|
| GET /api/health | Public | Process health and separate HA connection flag / 健康状态 |
| GET /api/meta | Public | Configured publicBaseUrl (or null) only / 二维码公开访问 origin |
| GET /api/session | Public | Current authentication/role / 会话信息 |
| POST /api/login | Password | {password}; sets session cookie / 登录 |
| POST /api/logout | Signed-in | Ends session / 退出 |
| GET /api/project | Admin | Draft snapshot: revision, publishedRevision, project / 获取草稿 |
| PUT /api/project | Admin | {project, expectedRevision}; validates and atomically saves draft / 保存草稿 |
| POST /api/validate | Admin | {project}; returns valid, errors, warnings / 校验 |
| POST /api/publish | Admin | {expectedRevision}; publishes current validated draft / 发布 |
| GET /api/home | Signed-in | Published snapshot; project may be null before first publish / 已发布快照 |
| GET /api/catalog | Admin | HA areas and entity catalog / HA 区域及设备实体目录 |
| GET /api/states | Signed-in | HA connection and state snapshot; controller/viewer limited to published bound entities / 状态快照 |
| GET /api/weather?entity_id=weather.example | Signed-in; published weather binding required for all roles | Up to seven daily forecasts, only date, temperature, low, condition and precipitation probability when available; offline returns an empty list / 实际天气预报（不补造数据） |
| GET /api/events | Signed-in | SSE events; state and published notices, session lifetime respected / 实时状态及发布事件 |
| POST /api/control | Admin or controller | {entityId, action, data}; published bound entity plus service allowlist / 设备控制 |
| POST /mcp | MCP bearer token | Streamable HTTP MCP, not cookie auth / MCP 端点 |

Unauthenticated protected requests return 401; disallowed role or an unbound device returns 403. A stale expectedRevision returns 409: re-read the current draft and review changes before retrying. Validation errors return 422. A blank project cannot be published. API clients should never assume that a successful command confirms a physical device changed state; observe the following HA state updates.

未经登录的受保护请求返回 401；权限不足或控制未发布绑定设备返回 403。expectedRevision 过期返回 409，应重新读取并检查草稿，不盲目重试。模型校验失败返回 422。空项目不能发布。服务调用成功并不等于真实设备已执行，请根据后续 HA 状态确认。

## Project data / 项目数据

For the complete types and validation, see [shared/project.ts](../shared/project.ts).

- Coordinate unit: metres; floor plan positions are [x,z], 3D positions are [x,y,z].
- Furniture rotation is in radians; positive dimensions measured in metres.
- Each floor holds rooms, walls, openings, furniture and bound devices. Openings refer to an existing wall; offset is centre distance along that wall.
- IDs must be stable and unique. References must identify existing floor, room, wall and material records as required.
- A valid draft revision does not alter the published snapshot until an explicit administrator publication.
- The data model validates geometry and references; manual review is still necessary for physical accuracy and safety.

## Control boundary / 控制边界

Domains/action sets are defined in [server/ha.ts](../server/ha.ts). The control endpoint rejects read-only viewers, unbound entities, disallowed service names and never honours a client-supplied entity_id override. Service data are restricted by per-domain field allowlists. Supported domains include light, switch, cover, climate, fan, media_player, scene, button, vacuum and humidifier as represented by the backend allowlist. Individual UI controls and valid attributes depend on the entity's capabilities and current state. No generic arbitrary service-call endpoint is available.

控制范围以 server/ha.ts 的服务白名单为准；观看者不能执行任何控制，禁止控制未发布绑定的实体，禁止通过 data 覆盖目标 entity_id，不提供任意 HA Service 调用代理。UI 能力依赖具体实体支持的操作。仅在用户明确发出控制时调用真实设备。

Example request shape (illustrative; not a command to execute):

~~~json
{
  "entityId": "light.example",
  "action": "turn_on",
  "data": {"brightness_pct": 40}
}
~~~
