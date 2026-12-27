# Security / 安全说明

## Deployment boundary / 部署边界

This is a self-hosted application for a trusted household LAN, not a public multi-tenant service. Use loopback by default; if other devices need access, bind to a specific trusted interface with firewall and preferably internal HTTPS. **Anonymous network visitors can see the published layout and operate its supported bound devices.** Only Home Assistant administrators authenticated through HA's official login may edit and publish or read the entity catalog. Same-origin request checks limit cross-site control, not a visitor who already has network access. Never port-forward, expose the app to the Internet, or put it on an unrestricted guest network. Avoid publishing sensitive controls.

本应用用于可信家庭局域网，并非公网多租户服务。默认仅回环地址访问；若要分享，需特定可信接口、防火墙及内网 HTTPS。**任何网络可达终端无需登录即可查看已发布布局并控制其支持的绑定设备。** HA 官方登录认证的管理员才能编辑、发布或读取实体目录。同源检查防范其他网站跨站控制，但不会限制本身有网络访问能力的访客。请勿公开端口或隧道、暴露公网或来宾网，不建议发布敏感控制。

Protect all passwords, HA long-lived access tokens, MCP tokens, private floor plans and the SQLite database. Never put these in issues, build arguments, Git repositories, screenshots, browser JavaScript, or QR codes. A separate least-privilege HA account is recommended where available. Rotate secrets and recreate the service to invalidate in-memory sessions if credentials are compromised. Use MCP only over a trusted private connection; the token grants draft editing authority.

保护所有密码、HA 长期访问令牌、MCP Token、私人户型及 SQLite 数据库。它们不应出现在公开问题、构建参数、Git、截图、浏览器脚本或二维码中。凭据泄露后，应撤销并更新相应令牌、重新创建服务使内存会话失效。MCP Token 具备草稿修改权限，只能授予可信客户端。

## Reporting vulnerabilities / 报告问题

Use GitHub private vulnerability reporting for this repository if enabled. Include the release version, a minimal synthetic reproduction, and impact. If private reporting is unavailable, open a public issue with only a non-sensitive summary and ask the maintainers for a private reporting channel. Do not include real home layouts, credentials or identifiable device data.

若仓库启用了 GitHub 私密漏洞报告，请使用该入口，提供版本、最小合成复现与影响。若暂不可用，请只在公开 Issue 中描述不含敏感信息的摘要，并请求维护者提供私密沟通渠道。不要提交真实户型、凭据或可识别设备数据。
