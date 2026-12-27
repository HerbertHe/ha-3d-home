# Contributing / 贡献指南

- Use Node.js 24+. Install locked dependencies with `npm ci` and run `npm test` and `npm run build` before opening a pull request.
- Keep tests synthetic. Mock Home Assistant rather than connecting to or controlling a contributor's live devices.
- Preserve the distinction between administrator draft editing, explicit publication, and anonymous published family access on a trusted private network. Only an HA-authenticated administrator may edit or publish; public control must remain same-origin and restricted to allowlisted operations on published bindings; MCP must not directly publish or control devices.
- Do not submit real floor plans, addresses, credentials, long-lived HA tokens, proprietary models, copied third-party application assets, or generated database files.
- Prefer small focused commits. Describe what changed and how it was tested, including limitations.
- Docker images are tested and released by GitHub Actions. No local Docker build is needed for the contribution workflow.
- Contributions must be compatible with GPL-3.0-only ([LICENSE](LICENSE)); retain third-party attribution and license notices. All original model assets should be independently authored.

中文：使用 Node.js 24+，提交 PR 前执行 `npm ci`、`npm test`、`npm run build`。使用合成数据和 mock HA 测试，不控制真实家电。保护草稿/已发布快照权限边界：仅 HA 认证管理员可编辑和发布；匿名家庭页操作必须同源、限定已发布绑定和服务白名单，MCP 禁止直接发布或控制真实设备。不要提交真实户型、凭据或专有资源。Docker 镜像由 GitHub Actions 构建发布；遵循 GPL-3.0-only。
