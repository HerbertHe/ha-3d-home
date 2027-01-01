# ha-3d-home

Home Assistant 三维家庭布局编辑与控制面板 / 3D home layout and control panel for Home Assistant.

[English documentation](docs/README.en.md) · [MCP 接入 / MCP](docs/MCP.md) · [API](docs/API.md) · [部署与发布 / Deployment & releases](docs/DEPLOYMENT.md)

## 项目概览

- 独立 Web 应用，以米为单位维护楼层、房间、墙面、门窗、家具和 HA 实体绑定；使用浏览器 WebGL 显示三维场景。
- 全屏沉浸式家庭视图，半透明墙体、五种控制模式以及浮动平面编辑工具栏；天气概览与预报仅展示已发布绑定的 HA 实际数据。
- 管理员在 `/editor` 使用 Home Assistant 官方登录流程编辑草稿、验证并发布；家庭访问页 `/home` 无需登录即可查看已发布快照并控制其中绑定的受支持实体，但不能编辑几何、读取草稿或实体目录。
- 连接真实 Home Assistant 后，可读取实体和区域目录、订阅状态，并为已发布且绑定的实体执行经过服务白名单限制的控制。
- MCP 提供草稿建模、校验、预览及发布审核请求。MCP 没有直接发布和控制真实设备的工具。
- 不配置 HA 时无法通过 HA 登录编辑器或控制设备；配置独立 MCP Token 后可进行离线草稿建模。
- 使用单容器运行，SQLite 数据保存在持久卷中。无需将 HA Token 交给浏览器。

## 设备模型与家庭面板

- 15 类原创 3D 设备造型（含电视、窗帘、百叶、灯具、空调、风扇、传感器、音响、扫地机器人），支持位置、旋转与缩放。可为同一 HA 实体绑定多个模型，例如一个开关控制多盏灯；模型样式不会改变控制权限。
- 编辑器「家庭面板」可明确选择天气、环境、场景和快捷实体。若仅一个可用天气来源，提供一键添加至草稿，仍须保存和发布。家庭页显示真实当前天气、环境、七日最高/最低温及逐小时气温（取决于 HA 提供者）；不模拟缺失值。
- 支持按 HA 实体能力调节亮度、RGB/色温、窗帘开合与叶片、空调模式和设温、风扇、媒体音量/输入源、净化器与扫地机器人控制。敏感门锁/门禁等设备维持只读。
- 支持透明/低墙、顶视/正视、楼层、过滤模式、画质、转动和重置视角。家庭页菜单可打开编辑器，仍需 HA 管理员登录。旧户型坐标、缩放及已发布权限无需重置。

## 功能对标清单

按 [JMGLink 的公开 README](https://github.com/freedomTT/JMGLink-ha-3d-home) 所描述的行为核对；本项目独立实现，不复制其代码、素材，也不承诺完全等价。

| 公开参考功能 / 需求 | 本项目当前状态 |
| --- | --- |
| 创建楼层、绘制房间墙体与门窗，放置家具和设备 | 已支持 2D 编辑与 3D 预览、尺寸、旋转、缩放。门扇开向、墙面开口与拼角使用统一几何。 |
| HA 实体映射与控制、一个开关多模型、彩色灯 | 已支持 15 类原创 3D 设备与显式模型选择；按 HA 的实体状态/能力匹配，不自动发明设备位置。多个模型可映射同一实体。亮度、RGB/色温、窗帘开合/旋转、电视、空调、风扇等按能力显示控制项；锁、门禁、安防敏感操作保持只读。 |
| 天气预报、自定义数据卡片名称和选择、场景 | 已支持管理员明确绑定天气、环境与快捷/场景实体、选定默认天气、按区域选择实体；显示真实天气/最高最低温/逐小时气温，场景执行二次确认。支持实体绑定名称；没有任意公式或任意自定义卡片插件。 |
| 控制页、楼层切换、独立 Docker 部署 | 已支持独立容器、持久化数据、家庭控制页、楼层与模式切换、透明/低墙、旋转、视角复位及画质选择。 |
| 手机访问、发布与编辑权限 | 家庭页可扫码访问；二维码仅包含家庭页 URL。草稿和发布独立，编辑器仅 HA 管理员认证；发布后可信局域网任何访问者可控制已绑定且允许操作的实体。MCP 可协助建模但不能控制设备或直接发布。 |
| HAOS Add-on Ingress、品牌渲染风格与实验语音助手 | 非等价：当前专注独立 Docker；采用本项目原创外观，不复刻品牌素材或卡通/奶油渲染预设；语音助手不包含在当前版本。 |

完整性范围以实际 HA 实体提供的能力与已绑定数据为准；未提供的天气指标和不存在的场景不伪造。已有户型不会因为更新自动添加实体或更改发布权限。

## 界面预览

以下为应用实际渲染截图，使用合成示例户型及模拟 HA 实体，不包含真实家庭数据。

### 家庭控制页

![家庭控制页示例](docs/screenshots/home-desktop.webp)

### 原创设备模型

![十五类设备造型](docs/screenshots/device-gallery.webp)

### 户型编辑器

![二维户型编辑器示例](docs/screenshots/editor-2d.webp)

### 手机控制页

<img src="docs/screenshots/mobile.webp" width="280" alt="手机控制页示例">

## Docker 安装

镜像由 GitHub Actions 发布，支持 Linux AMD64 和 ARM64。计划镜像为 `herberthe0229/ha-3d-home:0.1.0`；首个发布工作流成功后才可拉取。

在含 `compose.yaml` 的目录创建私有的 `.env` 文件：

~~~dotenv
HA_3D_HOME_IMAGE=herberthe0229/ha-3d-home:0.1.0
HA_3D_HOME_BIND=127.0.0.1
HA_3D_HOME_PORT=8099
HA_URL=
HA_PUBLIC_URL=
HA_TOKEN=
MCP_TOKEN=
PUBLIC_BASE_URL=http://127.0.0.1:8099
SECURE_COOKIE=false
~~~

设置容器可达的 HA_URL（例如 http://192.168.1.10:8123）及 HA_TOKEN（HA 长期访问令牌，仅服务端）。如浏览器需要通过不同地址访问同一 HA，请设置 HA_PUBLIC_URL。PUBLIC_BASE_URL 必须为浏览器能够访问的面板 HTTP(S) origin，HA 登录会使用该地址作为回调 origin。保持文件权限为仅当前用户可读写（Linux/macOS：chmod 600 .env），不要提交此文件。留空 MCP_TOKEN 可禁用 MCP。

~~~bash
docker compose pull
docker compose up -d
curl http://127.0.0.1:8099/api/health
~~~

浏览器打开 PUBLIC_BASE_URL 对应的 `/editor`，通过 Home Assistant 登录；只有 HA 管理员可编辑和发布。完成布局、绑定、验证后发布。手机应与服务位于同一可信局域网；如需手机访问，把 HA_3D_HOME_BIND 设置为宿主机特定局域网 IP 并同步修改 PUBLIC_BASE_URL 为手机可达的 origin（例如 http://192.168.1.20:8099 或 https://home.example.lan）。二维码只包含 `/home` 地址，不包含任何令牌，也无需额外登录。

**安全注意：任何能够访问面板的设备都能查看已发布布局和控制其中绑定的受支持实体。** 默认仅本机访问；如需局域网分享，应限制为受信任网段，避免把敏感实体发布。不要设置公网端口转发、公开隧道或互联网暴露。推荐内网 HTTPS 反代并设置 SECURE_COOKIE=true。完整部署说明见 [DEPLOYMENT](docs/DEPLOYMENT.md)。

## 开发与验证

需要 Node.js 24 或更高版本。开发验证不依赖 Docker：

~~~bash
npm ci
npm test
npm run build
~~~

用以下环境变量启动已构建的 Web 应用（令牌请通过安全的环境变量设置，而非保存在代码中）：

~~~bash
export PORT=8099
export DATA_PATH=./data/home.db
# 设置可达的 HA_URL、HA_PUBLIC_URL（如有需要）、PUBLIC_BASE_URL；安全设置 HA_TOKEN。
npm start
~~~

无需连接真实 HA 即可运行自动测试；浏览器管理端需要 HA 管理员认证。浏览器打开 `/editor`；`/home` 加载已发布快照。`/demo` 为本地示例，不等于真实家庭。裸机运行默认监听回环地址，容器内部监听所有接口但 Compose 默认仅映射至宿主机回环地址。

发布操作由 [GitHub Actions 工作流](.github/workflows/release.yml) 在版本标签上执行，不在本机构建 Docker 镜像。详细发布设置见 [DEPLOYMENT](docs/DEPLOYMENT.md)。

## 许可

[GPL-3.0-only](LICENSE)。视觉风格参考 JMGLink；实现与模型为独立编写的代码及程序生成几何，不包含其专有代码和资源。详见 [NOTICE](NOTICE)。
