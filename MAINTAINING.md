# 维护说明

本仓库是识趣 MCP 的公共目录与索引元数据，服务端由识趣主站（`https://www.shiqu.net/api/mcp`）托管。目录平台与 AI 索引器会抓这里的 `server.json`、`tools.json`、`README.md`、`llms.txt`。

## 改动后必跑

```sh
node scripts/validate.mjs         # 离线校验（CI 同款）
node scripts/validate.mjs --live  # 再对照线上 /api/mcp 的 initialize 与 tools/list
```

`--live` 会逐字比对线上 `tools/list` 与本仓库 `tools.json` 的工具 schema；工具契约变化时，同步更新 `tools.json`、`llms*.txt` 与 README 的工具表。

## 推送前必检（全部通过才可推送）

```sh
node scripts/preflight.mjs --confirm-manual
```

`preflight.mjs` 自动检查：文件清单、JSON、敏感信息、禁止短语（哈希比对）、占位令牌、PNG/SVG 素材、`validate.mjs` 离线与线上对照、关键公开地址、Git 单根提交 / noreply 身份 / 引用与 reflog 干净 / fsck 无异常 / 配置无凭据。脚本末尾列出的人工必检项需逐项确认，再加 `--confirm-manual` 重跑；任一项未通过都不要推送。

## 目录文件

| 文件 | 说明 |
|---|---|
| `server.json` | 官方 MCP Registry 清单（`io.github.reenva/shiqu-mcp`）；内容变更时递增 `version` |
| `tools.json` | 5 个工具的 JSON Schema、鉴权分组与 OAuth 发现地址 |
| `README.md` | 人类可读总览与接入示例 |
| `llms.txt` / `llms-full.txt` / `llms-install.md` | 给 AI 索引器与客户端的说明 |
| `glama.json` | Glama 目录的维护者声明 |
| `scripts/` | `validate.mjs` 目录校验；`preflight.mjs` 推送前必检 |
| `.github/workflows/` | `validate.yml` 推送校验；`publish-registry.yml` 手动发布官方 Registry |

## 推送

```sh
node scripts/preflight.mjs --confirm-manual
git add .
git commit -m "更新说明"
git push
```

## 发布到各目录

- **官方 MCP Registry**：在 GitHub Actions 手动运行 `publish-registry` 工作流（GitHub OIDC 认证，命名空间 `io.github.reenva/*`）；本地有可用的 `mcp-publisher` 时也可 `mcp-publisher login github && mcp-publisher publish`。
  每次内容变更要递增 `server.json` 的 `version`（已发布版本不可覆盖）；`description` 不超过 100 字。
- **Glama**：仓库公开后会被自动抓取；用 GitHub 账号登录 Glama 认领，`glama.json` 已声明维护者 `reenva`。
- **Smithery**：按其当前 CLI 文档用 URL 发布（`smithery mcp publish https://www.shiqu.net/api/mcp -n <workspace>/shiqu-mcp`，参数以官方文档为准）。
- **其余聚合站（mcp.so、PulseMCP、LobeHub 等）**：多数会自动抓 GitHub 或官方 Registry；未自动收录时提交仓库地址与本仓库的 `server.json` 即可。