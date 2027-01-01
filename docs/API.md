# HTTP API / HTTP 接口

The API is same-origin; editor authorisation uses an HttpOnly administrator session cookie issued after Home Assistant OAuth. The published home is anonymous; mutating panel requests require an exact same-origin Origin header. Service responses are JSON except the SSE stream. The server holds the Home Assistant access token. Do not send that token to frontend code.

接口与 UI 同源，使用 HttpOnly 会话 Cookie。除 SSE 流外均返回 JSON。HA Token 仅由后端持有。管理端通过 Home Assistant OAuth 验证管理员并发放会话 Cookie；已发布家庭页匿名访问。修改或控制接口要求同源 Origin。

| Method and endpoint | Permission | Input / purpose |
|---|---|---|
| GET /api/health | Public | Process health and separate HA connection flag / 健康状态 |
| GET /api/meta | Public | Configured publicBaseUrl (or null) and authAvailable / 登录及二维码 origin |
| GET /api/session | Public | Current authentication/role / 会话信息 |
| GET /api/auth/login | Public | Starts HA OAuth and redirects browser to configured HA / 跳转至 HA 官方登录 |
| GET /api/auth/callback | OAuth state and browser cookie | Verifies authorization code and HA administrator; issues session / 验证 OAuth 及管理员身份 |
| POST /api/logout | Same-origin | Ends administrator session / 退出 |
| GET /api/project | Admin | Draft snapshot: revision, publishedRevision, project / 获取草稿 |
| PUT /api/project | Admin | {project, expectedRevision}; validates and atomically saves draft / 保存草稿 |
| POST /api/validate | Admin | {project}; returns valid, errors, warnings / 校验 |
| POST /api/publish | Admin | {expectedRevision}; publishes current validated draft / 发布 |
| GET /api/home | Public | Published snapshot; project may be null before first publish / 已发布快照 |
| GET /api/catalog | Admin | HA areas and entity catalog / HA 区域及设备实体目录 |
| GET /api/states | Public | HA connection and sanitized state snapshot; limited to published bound entities / 状态快照 |
| GET /api/weather?entity_id=weather.example&type=daily | Public; published weather binding required | Choose daily (up to seven days; default) or hourly (up to 24 hours); only date, temperature, optional low, condition and precipitation probability when available; offline returns an empty list / 实际天气预报（不补造数据） |
| GET /api/events | Public | SSE events; sanitized published state and published revision notices / 实时状态及发布事件 |
| POST /api/control | Public, same-origin | {entityId, action, data}; published bound entity plus service allowlist / 设备控制 |
| POST /mcp | MCP bearer token | Streamable HTTP MCP, not cookie auth / MCP 端点 |

Unauthenticated protected requests return 401; an invalid request origin or unbound device returns 403. A stale expectedRevision returns 409: re-read the current draft and review changes before retrying. Validation errors return 422. A blank project cannot be published. API clients should never assume that a successful command confirms a physical device changed state; observe the following HA state updates.

未经登录的受保护请求返回 401；跨站请求或控制未发布绑定设备返回 403。expectedRevision 过期返回 409，应重新读取并检查草稿，不盲目重试。模型校验失败返回 422。空项目不能发布。服务调用成功并不等于真实设备已执行，请根据后续 HA 状态确认。

## Project data / 项目数据

For the complete types and validation, see [shared/project.ts](../shared/project.ts).

- Coordinate unit: metres; floor plan positions are [x,z], 3D positions are [x,y,z].
- Furniture rotation is in radians; positive dimensions measured in metres.
- Each floor holds rooms, walls, openings, furniture and bound devices. Openings refer to an existing wall; offset is centre distance along that wall.
- Optional room bindings.controls hold explicitly chosen non-geometric room control entities. The dashboardWidgets list holds explicitly published weather, scene and environment/shortcut bindings.
- IDs must be stable and unique. References must identify existing floor, room, wall and material records as required.
- A valid draft revision does not alter the published snapshot until an explicit administrator publication.
- The data model validates geometry and references; manual review is still necessary for physical accuracy and safety.

## Control boundary / 控制边界

Domains/action sets are defined in [server/ha.ts](../server/ha.ts). The control endpoint rejects invalid request origins, unbound entities, disallowed service names and never honours a client-supplied entity_id override. Service data are validated per action: unsupported fields, missing required inputs, out-of-range values, unsupported capabilities and choices are rejected. Unavailable devices return 409; disconnected HA returns 503. Sensitive garage/door/gate/damper cover types cannot be controlled from the public panel. Supported domains include light, switch, cover, climate, fan, media_player, scene, button, vacuum and humidifier as represented by the backend allowlist. Individual UI controls and valid attributes depend on the entity's capabilities and current state. No generic arbitrary service-call endpoint is available.

控制范围以 server/ha.ts 的服务白名单为准；控制请求须同源，禁止控制未发布绑定的实体，不允许额外参数或通过 data 覆盖目标 entity_id；按具体操作检查必需字段、数值范围、能力与可选模式。设备不可用返回 409，HA 未连接返回 503。车库门、大门等敏感 cover 类型不能由公开面板控制。不提供任意 HA Service 调用代理。UI 能力依赖具体实体支持的操作。仅在用户明确发出控制时调用真实设备。

Anonymous visitors on a reachable network can use these allowed controls; this is not a public service. See [Security](../SECURITY.md). The Origin header prevents a different website from triggering browser requests, but does not authenticate a network client.

Example request shape (illustrative; not a command to execute):

~~~json
{
  "entityId": "light.example",
  "action": "turn_on",
  "data": {"brightness_pct": 40}
}
~~~
