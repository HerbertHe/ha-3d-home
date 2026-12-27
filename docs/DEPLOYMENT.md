# Deployment and releases / 部署与发布

[中文 README](../README.md) · [English README](README.en.md)

## 1. Run a released image / 运行已发布镜像

The release workflow publishes a single multi-platform image (Linux AMD64 and ARM64) to Docker Hub. The intended first release image is `herberthe0229/ha-3d-home:0.1.0`. Until a release has succeeded, the image is not available.

在包含 `compose.yaml` 的目录，将 README 中的环境变量放在私密 `.env` 文件中，设置实际镜像名称、HA 地址和服务端访问令牌。随后执行：

~~~bash
chmod 600 .env
docker compose pull
docker compose up -d
docker compose ps
curl http://127.0.0.1:8099/api/health
~~~

The default published port is 8099 on the loopback interface. The container runs under the standard Node nonroot account (UID 1000), with dropped capabilities, no-new-privileges, a read-only root filesystem, a temporary /tmp and persistent /data. For a Linux bind mount instead of the named data volume, pre-create the directory with permissions allowing UID 1000 to write.

默认仅在 127.0.0.1 映射端口 8099。容器以非 root 用户（UID 1000）运行，根文件系统只读、删除额外 capabilities，持久卷位于 /data。若改为 Linux 宿主目录挂载，请提前准备 UID 1000 可写的目录。

### Settings / 配置项

| Environment variable | Description / 说明 |
|---|---|
| HA_3D_HOME_IMAGE | Compose only; default first release image herberthe0229/ha-3d-home:0.1.0; override with another released tag or digest / 默认发布镜像及可覆盖版本 |
| HA_3D_HOME_BIND | Compose only; host IPv4 bind, default 127.0.0.1 / 默认仅本机 |
| HA_3D_HOME_PORT | Compose only; host port, default 8099 / 宿主映射端口 |
| HOST | Bare-metal listener default 127.0.0.1; Compose sets container listener 0.0.0.0 / 裸机默认仅回环，容器内部允许端口映射 |
| PORT | Service listener port, default 8099 / 服务端口 |
| DATA_PATH | SQLite path; image default /data/home.db / 数据文件路径 |
| HA_URL | Container-reachable HA origin, e.g. http://192.168.1.10:8123 / 后端可达 HA 根地址 |
| HA_PUBLIC_URL | Optional browser-reachable origin for the same HA; defaults to HA_URL / 浏览器可达的同一 HA 地址 |
| HA_TOKEN | HA long-lived access token; needed for entity catalog, state and control / HA 长期访问令牌 |
| MCP_TOKEN | Independent high-entropy bearer token; empty disables MCP / 独立的随机 MCP Token，空值禁用 |
| PUBLIC_BASE_URL | Canonical browser-reachable HTTP(S) origin for OAuth callback and QR; no path/query/credentials / HA 登录回调及二维码的面板访问地址 |
| SECURE_COOKIE | Set true when the browser accesses via HTTPS (automatically enabled for HTTPS PUBLIC_BASE_URL) / HTTPS 访问时设为 true |

HA_TOKEN and MCP_TOKEN can instead be provided by the matching *_FILE variable. Do not set both the direct value and file variable. The file must be readable by the service user. The supplied Compose file uses direct variables from your private .env; for file-based credentials, clear the direct variable in a Compose override, mount the private file read-only and set the associated *_FILE path. Ensure UID 1000 can read it without making it world-readable. Do not put secrets in build contexts.

HA_TOKEN 和 MCP_TOKEN 支持对应的 *_FILE 环境变量；直接变量与文件变量不可同时设置。默认 Compose 使用私密 .env。如改用文件凭据，通过 override 清除直接变量，挂载只读文件并设置 *_FILE 路径。确保 UID 1000 可读取凭据，同时禁止无关用户读取。不要把真实凭据放入构建上下文。

### Home Assistant setup / 接入 HA

1. Set HA_URL to the container-reachable origin of the HA instance. 127.0.0.1 inside a container is not the HA host. Optionally set HA_PUBLIC_URL if browsers use another origin for that same instance.
2. Set PUBLIC_BASE_URL to the exact origin where the browser opens the panel, including scheme and port. This origin is used as HA's OAuth client identity and callback base. Use a private DNS name that administrators and phones can reach; for HTTPS, configure SECURE_COOKIE=true. HA login uses the official [Home Assistant authentication API](https://developers.home-assistant.io/docs/auth_api/) and verifies administrator status before editing. Do not enter an HA password into the panel itself.
3. Create a separate [HA long-lived access token](https://www.home-assistant.io/docs/authentication/) in the appropriate user profile for server-side entity access and permitted control. The service token is independent of the interactive administrator session; do not put it in browser code or QR links. Assign the minimum effective permissions.
4. Recreate after configuration changes: `docker compose up -d --force-recreate`. Verify /api/health: ok is app health, haConnected is the separate HA state connection. Authenticate in /editor, bind actual entities, review and publish. No device control is possible through the panel until published bindings exist.

HA_URL 填写容器可达 HA 根地址；HA_PUBLIC_URL 可填写浏览器访问同一实例的不同地址。PUBLIC_BASE_URL 为面板的唯一浏览器可达 origin，用于 HA OAuth 登录回调与二维码。通过 HA 官方页面认证管理员；无需独立面板密码。HA 长期令牌仅供服务端目录、状态与控制，和管理员交互登录相互独立。变更配置后重新创建容器；查看 /api/health，ok 表示应用健康，haConnected 表示 HA 连接。编辑、绑定、审核并发布后，家庭页才能控制受支持的绑定实体。

### Trusted phone access / 手机访问与二维码

Set HA_3D_HOME_BIND to a specific private LAN IP only when other devices should access the panel. Update PUBLIC_BASE_URL to that reachable origin and recreate the container. Restrict access to explicitly trusted devices/subnets via firewall. For an internal HTTPS reverse proxy, preserve original Host, support streaming SSE and disable buffering; set SECURE_COOKIE=true. The QR points to /home and carries no credentials. **Anyone who can reach that page can see the published home and control its supported bound devices; no login is required.** Editing, publishing and HA catalog access remain administrator-only. Avoid binding sensitive controls; never port-forward or use a public tunnel. If the LAN includes untrusted guests or IoT devices, use network isolation and firewall rules rather than relying on the panel's administrator login to protect published controls.

如需手机访问，HA_3D_HOME_BIND 设置特定可信局域网 IP，PUBLIC_BASE_URL 同步设置为手机实际可达的 origin，重新创建容器，防火墙仅允许可信终端/网段。推荐内网 HTTPS 反代，保留 Host、支持 SSE 且关闭缓冲，设置 SECURE_COOKIE=true。**二维码只指向 /home；任何能访问该页的终端都可查看已发布模型和控制其支持的绑定实体，无需登录。** 编辑、发布和实体目录仍仅 HA 管理员可访问。不要公开转发端口、暴露公网或建立无保护公网隧道，不建议发布敏感设备控制。来宾或不可信 IoT 设备应通过网络隔离限制访问。

### Back up and upgrade / 备份与升级

Stop the app before copying the entire persistent /data volume, including any SQLite sidecar files; keep the backup encrypted or otherwise private. Do not use `docker compose down -v` unless you deliberately intend to delete the volume. To upgrade, select an explicitly published tag, take a consistent data backup, and use `docker compose pull` followed by `docker compose up -d`. Verify health after upgrade. A released tag is preferable to latest when reproducible deployments matter.

停止应用后备份完整 /data 持久数据卷（包括 SQLite 伴随文件），私密保存。非明确删除数据时不要使用 docker compose down -v。升级前备份数据、选择已发布版本标签、拉取镜像并重新创建服务，最后验证健康状态。

## 2. GitHub Actions releases / 自动发布

CI on main and pull requests runs locked Node.js installation, tests and a production build. It builds and smoke-tests one image for each supported architecture on GitHub-hosted runners, using synthetic OAuth/HA fixtures and no live HA connection. A Trivy scan blocks fixable high/critical container vulnerabilities. The Docker build and scan are not performed on the local workstation. Unfixed vulnerabilities, unsupported findings, and dependency-specific issues remain possible: a green scan is not a security guarantee.

主分支与 PR 执行 Node.js 构建、测试及双架构容器冒烟测试，通过临时合成 HA OAuth 测试服务，不连接真实 HA。Trivy 阻止可修复的高/严重漏洞。所有容器构建在 GitHub 运行器中执行，通过扫描并不代表没有其他漏洞。

Before creating a release tag, configure these repository Actions values in GitHub:

| Type | Name | Purpose |
|---|---|---|
| Variable | DOCKERHUB_USERNAME | Docker Hub login account / 登录用户名 |
| Variable | DOCKERHUB_NAMESPACE | Optional destination organization/user (defaults to username) / 可选镜像命名空间 |
| Secret | DOCKERHUB_TOKEN | A scoped Docker Hub access token with permission to push this repository / 限定推送权限的访问令牌 |

Create or select the matching Docker Hub repository first. Keep the token in GitHub Actions Secrets, not repository files. Restrict who may create version tags. The release workflow is triggered by a pushed `vX.Y.Z` or corresponding prerelease tag and validates that it equals the version in package.json. It reruns CI before logging into the registry and publishing the OCI manifest. A stable release produces a versioned tag and latest; prereleases only receive their versioned tag. Publish stable versions in increasing order so latest remains the newest stable release. The registry build includes BuildKit provenance and an SBOM. All third-party Actions are pinned to reviewed commit IDs.

首次发布前创建对应 Docker Hub 仓库，配置上述 GitHub Actions Variables/Secret，并保护版本标签。提交中的 package.json 版本应与 v 前缀标签一致；标签触发双架构检查与发布，稳定版同时生成版本标签和 latest，预发布不更新 latest。按版本递增顺序发布。镜像包含 SBOM、构建 provenance，第三方 GitHub Action 固定到完整 commit SHA。

Only after review and successful local source tests, a maintainer may create/push a tag. For example, if package.json is actually 0.1.0:

~~~bash
git tag v0.1.0
git push origin v0.1.0
~~~

Check the GitHub Actions result and inspect the published image's manifest for both architectures before announcing an available release. The OCI source label points to the corresponding source repository and the revision label identifies the exact source commit. The matching tagged source under GPL-3.0-only must remain available alongside distributed images.
