# ha-3d-home

Home Assistant 三维家庭布局编辑与控制面板 / 3D home layout and control panel for Home Assistant.

[English documentation](docs/README.en.md) · [MCP 接入 / MCP](docs/MCP.md) · [API](docs/API.md) · [部署与发布 / Deployment & releases](docs/DEPLOYMENT.md)

## 项目概览

- 独立 Web 应用，以米为单位维护楼层、房间、墙面、门窗、家具和 HA 实体绑定；使用浏览器 WebGL 显示三维场景。
- 全屏沉浸式家庭视图，半透明墙体、五种控制模式以及浮动平面编辑工具栏；天气概览与预报仅展示已发布绑定的 HA 实际数据。
- 管理员在 `/editor` 编辑草稿、验证并发布；家庭访问页 `/home` 使用已发布快照。Controller 可控制已发布绑定实体但不能编辑几何；Viewer 仅可查看，不可控制设备或修改几何。
- 连接真实 Home Assistant 后，可读取实体和区域目录、订阅状态，并为已发布且绑定的实体执行经过服务白名单限制的控制。
- MCP 提供草稿建模、校验、预览及发布审核请求。MCP 没有直接发布和控制真实设备的工具。
- 离线可编辑模型；不配置 HA 时，不会发出设备控制。
- 使用单容器运行，SQLite 数据保存在持久卷中。无需将 HA Token 交给浏览器。

## Docker 安装

镜像由 GitHub Actions 发布，支持 Linux AMD64 和 ARM64。以下配置中的镜像命名空间应替换为实际发布地址；在首个镜像发布前无需执行 Docker 拉取命令。

在含 `compose.yaml` 的目录创建私有的 `.env` 文件：

~~~dotenv
HA_3D_HOME_IMAGE=your-dockerhub-namespace/ha-3d-home:0.1.0
HA_3D_HOME_BIND=127.0.0.1
HA_3D_HOME_PORT=8099
ADMIN_PASSWORD=
CONTROLLER_PASSWORD=
VIEWER_PASSWORD=
HA_URL=
HA_TOKEN=
MCP_TOKEN=
PUBLIC_BASE_URL=
SECURE_COOKIE=false
~~~

用随机强密码填入 ADMIN_PASSWORD（至少 12 字符），可选地设置家庭控制者 CONTROLLER_PASSWORD 和只读观看者 VIEWER_PASSWORD（都至少 12 字符且互不相同，同样不同于管理员密码）。保持文件权限为仅当前用户可读写（Linux/macOS：`chmod 600 .env`），不要提交此文件。留空 MCP_TOKEN 可禁用 MCP；留空 HA_URL、HA_TOKEN 可离线编辑。

~~~bash
docker compose pull
docker compose up -d
curl http://127.0.0.1:8099/api/health
~~~

浏览器打开 `http://127.0.0.1:8099/editor` 登录管理端。完成布局、绑定、验证后发布。手机应与服务位于同一可信局域网；如需手机访问，把 HA_3D_HOME_BIND 设置为宿主机特定局域网 IP，并使用该 IP 或 HTTPS 域名打开编辑页生成二维码。二维码只包含 `/home` 的访问地址，不包含登录密码、MCP Token 或 HA Token。访问者需使用已配置的 Controller、Viewer 或管理员密码登录；若两个可选密码均未配置，则只有管理员可登录。可设置 PUBLIC_BASE_URL 为手机可达的完整 HTTP(S) origin，如 https://home.example.lan，以使二维码使用该地址。

仅在可信网络内使用；优先用 HTTPS 反向代理并设置 SECURE_COOKIE=true。不建议将 8099 直接暴露到公网。完整部署说明见 [DEPLOYMENT](docs/DEPLOYMENT.md)。

## 开发与验证

需要 Node.js 24 或更高版本。开发验证不依赖 Docker：

~~~bash
npm ci
npm test
npm run build
~~~

用以下环境变量启动已构建的 Web 应用（密码请通过安全的环境变量设置，而非保存在代码中）：

~~~bash
export PORT=8099
export DATA_PATH=./data/home.db
# 在当前终端安全设置 ADMIN_PASSWORD，至少 12 字符。
npm start
~~~

无需连接真实 HA 即可编辑及运行自动测试。浏览器打开 `/editor`；`/home` 加载已发布快照。`/demo` 为本地示例，不等于真实家庭。服务进程监听所有容器网络接口；裸机运行也一样，请配置防火墙限制端口访问。

发布操作由 [GitHub Actions 工作流](.github/workflows/release.yml) 在版本标签上执行，不在本机构建 Docker 镜像。详细发布设置见 [DEPLOYMENT](docs/DEPLOYMENT.md)。

## 许可

[GPL-3.0-only](LICENSE)。视觉风格参考 JMGLink；实现与模型为独立编写的代码及程序生成几何，不包含其专有代码和资源。详见 [NOTICE](NOTICE)。
