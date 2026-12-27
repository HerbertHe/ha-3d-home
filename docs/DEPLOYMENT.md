# Deployment and releases / 部署与发布

[中文 README](../README.md) · [English README](README.en.md)

## 1. Run a released image / 运行已发布镜像

The release workflow publishes a single multi-platform image (Linux AMD64 and ARM64) to Docker Hub. Use the actual released image name, for example `your-namespace/ha-3d-home:0.1.0`, not this placeholder. Until a release has succeeded, the image is not available.

在包含 `compose.yaml` 的目录，将 README 中的环境变量放在私密 `.env` 文件中，设置实际镜像名称及随机密码。随后执行：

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
| HA_3D_HOME_IMAGE | Compose only; released image with tag or digest / 实际发布的带 tag 或 digest 的镜像 |
| HA_3D_HOME_BIND | Compose only; host IPv4 bind, default 127.0.0.1 / 默认仅本机 |
| HA_3D_HOME_PORT | Compose only; host port, default 8099 / 宿主映射端口 |
| PORT | Service listener port, default 8099 / 服务端口 |
| DATA_PATH | SQLite path; image default /data/home.db / 数据文件路径 |
| ADMIN_PASSWORD | Required, at least 12 characters / 必需，至少 12 字符 |
| CONTROLLER_PASSWORD | Optional, 12+ characters; published device control, no geometry editing / 家庭控制者 |
| VIEWER_PASSWORD | Optional, 12+ characters; read-only published view / 只读观看者 |
| HA_URL | HA origin, e.g. http://192.168.1.10:8123 / HA 根地址 |
| HA_TOKEN | HA long-lived access token; if absent, offline mode / HA 长期访问令牌 |
| MCP_TOKEN | Independent high-entropy bearer token; empty disables MCP / 独立的随机 MCP Token，空值禁用 |
| PUBLIC_BASE_URL | Optional HTTP(S) origin, no path/query/credentials; canonical QR address / 可选二维码访问地址 |
| SECURE_COOKIE | Set true when the browser accesses via HTTPS (automatically enabled for HTTPS PUBLIC_BASE_URL) / HTTPS 访问时设为 true |

Admin, controller and viewer passwords must all be distinct. Each of ADMIN_PASSWORD, CONTROLLER_PASSWORD, VIEWER_PASSWORD, HA_TOKEN and MCP_TOKEN can instead be provided by its matching *_FILE variable. Do not set both the direct value and file variable. The file must be readable by the service user. The supplied Compose file uses direct environment variables from your private `.env`; for file-based credentials, clear the direct variable in a Compose override, mount the private file read-only at a container path and set the appropriate *_FILE variable there. For Linux, check the mapped file's ownership and mode so UID 1000 can read it without making it world-readable. Do not store real values or secret files in build contexts.

所有上述凭据支持对应的 *_FILE 环境变量（例如 ADMIN_PASSWORD_FILE）；直接变量与文件变量不能同时设置。默认 Compose 使用私密 .env 中的直接变量。如采用文件凭据，使用 override 将直接变量置空，挂载只读凭据文件并设置 *_FILE 路径。文件必须可由容器 UID 1000 读取，同时禁止无关用户读取。不要把真实凭据放入构建上下文。

### Home Assistant setup / 接入 HA

1. Configure HA_URL with the reachable base origin of the Home Assistant instance. Ensure the container can reach this address; 127.0.0.1 inside a container is not the HA host.
2. Create a separate HA access token in the relevant user profile (Long-lived access tokens) and store it only in the service environment. Use the minimum effective HA permissions for registry reading and desired entity control; if HA refuses a request, check its account permissions rather than exposing the token in browser code.
3. Recreate the container after changing environment variables: `docker compose up -d --force-recreate`. Check `/api/health`: `ok` is process health; `haConnected` is the separate HA connection state. Use the administrator's entity catalog to verify the connection.
4. Assign bindings, save and publish. Only a published bound entity can receive an allowed control request through this app.

填写容器可达的 HA 根地址，创建独立的 HA 长期访问令牌，仅保存在服务端配置中；变更配置后重新创建容器。/api/health 的 ok 代表本应用运行，haConnected 则代表 HA WebSocket 连接状态。管理员通过实体目录确认连接、为模型绑定实体并发布。不要把 HA Token 放在浏览器或二维码中。

### Trusted phone access / 手机访问与二维码

Open the administrator editor using the hostname/IP address that the phone can actually reach. Loopback addresses in a QR are not reachable from another device. To bind the service to a specific trusted LAN IP set HA_3D_HOME_BIND to that host IP, apply the configuration, and allow port 8099 only from your intended local subnet. Prefer a TLS reverse proxy with original Host preserved, TLS, streaming SSE support, SECURE_COOKIE=true, and no buffer for the event stream. The QR points to /home, never carries access credentials, and does not bypass sign-in. Set PUBLIC_BASE_URL to the reachable HTTP(S) origin if needed (no path, credentials, query or fragment). A controller can control supported devices in the published home but cannot edit its geometry; a viewer can only read the published home and state. If no optional role passwords are set, only admins can sign in.

用手机可以访问的 IP 或域名打开管理编辑页，再生成分享二维码。不要使用 localhost 地址进行手机分享；将端口限制在可信家庭网段。推荐 HTTPS 反代，保留原始 Host 请求头，支持 SSE 流式传输并关闭相关缓冲。二维码只指向 /home，不包含任何凭据，不跳过登录。必要时设置 PUBLIC_BASE_URL 为手机可达的 HTTP(S) origin（不含路径、凭据、查询参数及锚点）。控制者可以控制已发布绑定的受支持设备但不能修改几何；观看者只读。两个可选角色密码都为空时仅管理员可登录。

### Back up and upgrade / 备份与升级

Stop the app before copying the entire persistent /data volume, including any SQLite sidecar files; keep the backup encrypted or otherwise private. Do not use `docker compose down -v` unless you deliberately intend to delete the volume. To upgrade, select an explicitly published tag, take a consistent data backup, and use `docker compose pull` followed by `docker compose up -d`. Verify health after upgrade. A released tag is preferable to latest when reproducible deployments matter.

停止应用后备份完整 /data 持久数据卷（包括 SQLite 伴随文件），私密保存。非明确删除数据时不要使用 docker compose down -v。升级前备份数据、选择已发布版本标签、拉取镜像并重新创建服务，最后验证健康状态。

## 2. GitHub Actions releases / 自动发布

CI on main and pull requests runs locked Node.js installation, tests and a production build. It builds and smoke-tests one image for each supported architecture on GitHub-hosted runners, using synthetic credentials and no live HA connection. A Trivy scan blocks fixable high/critical container vulnerabilities. The Docker build and scan are not performed on the local workstation. Unfixed vulnerabilities, unsupported findings, and dependency-specific issues remain possible: a green scan is not a security guarantee.

主分支与 PR 执行 Node.js 构建、测试及双架构容器冒烟测试，使用随机临时测试凭据，不连接真实 HA。Trivy 阻止可修复的高/严重漏洞。所有容器构建在 GitHub 运行器中执行，通过扫描并不代表没有其他漏洞。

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
