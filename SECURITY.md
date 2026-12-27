# Security / 安全说明

## Deployment boundary / 部署边界

This is a self-hosted application for a trusted household LAN, not a public multi-tenant service. Use the loopback binding by default, or a specific trusted interface/firewall with an HTTPS reverse proxy. Use distinct strong administrator/controller/viewer passwords. Controllers may control devices in the published home; viewers are read-only. Share controller access only with trusted household members.

本应用用于家庭自托管环境，不是面向公网的多租户服务。默认仅在回环地址发布端口；若需局域网访问，结合防火墙及 HTTPS 反向代理。管理员、控制者及观看者使用不同的强密码。控制者能够控制已发布绑定的真实设备，观看者完全只读；请仅向受信任的家人分享控制权限。

Protect all passwords, HA long-lived access tokens, MCP tokens, private floor plans and the SQLite database. Never put these in issues, build arguments, Git repositories, screenshots, browser JavaScript, or QR codes. A separate least-privilege HA account is recommended where available. Rotate secrets and recreate the service to invalidate in-memory sessions if credentials are compromised. Use MCP only over a trusted private connection; the token grants draft editing authority.

保护所有密码、HA 长期访问令牌、MCP Token、私人户型及 SQLite 数据库。它们不应出现在公开问题、构建参数、Git、截图、浏览器脚本或二维码中。凭据泄露后，应撤销并更新相应令牌、重新创建服务使内存会话失效。MCP Token 具备草稿修改权限，只能授予可信客户端。

## Reporting vulnerabilities / 报告问题

Use GitHub private vulnerability reporting for this repository if enabled. Include the release version, a minimal synthetic reproduction, and impact. If private reporting is unavailable, open a public issue with only a non-sensitive summary and ask the maintainers for a private reporting channel. Do not include real home layouts, credentials or identifiable device data.

若仓库启用了 GitHub 私密漏洞报告，请使用该入口，提供版本、最小合成复现与影响。若暂不可用，请只在公开 Issue 中描述不含敏感信息的摘要，并请求维护者提供私密沟通渠道。不要提交真实户型、凭据或可识别设备数据。
