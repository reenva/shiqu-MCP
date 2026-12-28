# 识趣 MCP · shiqu-mcp

<img src="assets/icon-192.png" width="72" height="72" alt="识趣">

识趣（shiqu.net）的远程 MCP 服务端公开目录与索引元数据：把识趣的新产品、榜单与讨论接进 Claude、Cursor 等 AI 客户端；授权后也能让 AI 起草并提交产品。

[![MCP](https://img.shields.io/badge/MCP-2025--06--18-1f6feb)](https://modelcontextprotocol.io)
[![Transport](https://img.shields.io/badge/transport-streamable--http-2ea043)](#接入30-秒)
[![Auth](https://img.shields.io/badge/auth-OAuth%202.1%20%2F%20Bearer-d29922)](#授权)
[![License](https://img.shields.io/badge/license-MIT-555)](LICENSE)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-reenva-shiqu-mcp-46b29a74/badge.svg)](https://www.tensorblock.co/mcp/servers/github-reenva-shiqu-mcp-46b29a74)


- **MCP 端点**：`https://www.shiqu.net/api/mcp`
- **传输**：Streamable HTTP（JSON-RPC 2.0，`POST`；通知消息返回 `202`）
- **协议版本**：`2025-06-18`（`initialize` 协商）
- **接入文档**：<https://www.shiqu.net/mcp>
- **令牌管理**：<https://www.shiqu.net/me/api>

> 本仓库只放公共目录与索引元数据；服务端由识趣（shiqu.net）托管与维护。

## 接入（30 秒）

1. 只读工具**无需令牌**：直接把 `https://www.shiqu.net/api/mcp` 填进客户端。
2. 写入工具（`draft_product` / `submit_product`）需要 `submit` 权限：
   - 推荐：支持远程 OAuth 的客户端会在首次调用时按 `401 + WWW-Authenticate` 自动发现并打开识趣授权页；
   - 或到 <https://www.shiqu.net/me/api> 新建带 `submit` 权限的令牌（`shq_` 开头，只显示一次），作为 `Authorization: Bearer shq_…` 传入。

### Claude Code

```sh
# 只读：不带头也可以（需要写入时首次调用会引导 OAuth 授权）
claude mcp add --transport http shiqu https://www.shiqu.net/api/mcp

# 手工令牌（可读可写）
claude mcp add --transport http shiqu https://www.shiqu.net/api/mcp \
  --header "Authorization: Bearer shq_你的令牌"
```

### 客户端配置

```json
{
  "mcpServers": {
    "shiqu": {
      "type": "http",
      "url": "https://www.shiqu.net/api/mcp",
      "headers": {
        "Authorization": "Bearer shq_你的令牌"
      }
    }
  }
}
```

> `headers` 可省略：只读不需要；写入时客户端若支持远程 OAuth 会自动走授权流程。

### Cline

在 Cline 的 **MCP Servers → Remote Servers** 添加名称 `shiqu`、URL `https://www.shiqu.net/api/mcp`、传输选 **Streamable HTTP**；或用 CLI：

```sh
cline mcp add shiqu https://www.shiqu.net/api/mcp --transport streamableHttp --yes
```

手动编辑 `cline_mcp_settings.json` 时：

```json
{
  "mcpServers": {
    "shiqu": {
      "type": "streamableHttp",
      "url": "https://www.shiqu.net/api/mcp",
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

更多现成片段见 [`examples/`](examples/)：Cursor、VS Code、Claude Desktop（stdio 桥接）、curl。

## 工具

5 个工具，完整 JSON Schema 见 [`tools.json`](tools.json)（与线上 `tools/list` 保持一致）。

| 工具 | 权限 | 签名 | 说明 |
|---|---|---|---|
| `list_top` | 只读 · 免令牌 | `list_top(period?, limit?)` | 读今日榜（`day`）/ 周榜（`week`）/ 月榜（`month`）；`limit` 1–50，默认 10。返回名次、票数、站内链接 |
| `get_product` | 只读 · 免令牌 | `get_product(id)` | 按 id 取已发布产品详情：分类、完整介绍、票数、站内链接 |
| `search` | 只读 · 免令牌 | `search(query, limit?)` | 站内搜产品（名称 / 详细介绍 / 网址）；`limit` 1–20，默认 5 |
| `draft_product` | 需 `submit` | `draft_product(url)` | 给官网地址，AI 读页面起草名称、介绍、标签、LOGO。**不保存、不发布**；每分钟最多 3 次；AI 起草暂不可用时返回提示 |
| `submit_product` | 需 `submit` | `submit_product(name, category, url?, coverUrl?, description?, tags?)` | 以授权账号名义提交，**进入人工审核**；同一网址不能重复提交；10 分钟最多 20 次 |

推荐写流程：`draft_product(url)` → 把草稿给用户核对、改好 → `submit_product(...)`。

### submit_product 参数

| 参数 | 必填 | 说明 |
|---|---|---|
| `name` | 是 | 产品名，2–60 字 |
| `category` | 是 | 产品形态 key：`web` / `mobile` / `desktop` / `extension` / `hardware` / `asset`（以 `/api/v1/meta` 为准） |
| `url` | 否 | 官网链接；没写协议自动补 `https://`（如 `example.com`） |
| `coverUrl` | 否 | 产品 LOGO 地址（可直接用 `draft_product` 返回的 `coverUrl`） |
| `description` | 否 | 详细内容，可含 HTML |
| `tags` | 否 | 标签数组，最多 5 个，每个不超过 24 字 |

### 调用示例

```sh
# initialize（握手，免令牌）
curl -s https://www.shiqu.net/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"my-client","version":"1.0"}}}'

# tools/list
curl -s https://www.shiqu.net/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'

# 查周榜前 2（免令牌）
curl -s https://www.shiqu.net/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_top","arguments":{"period":"week","limit":2}}}'
```

`tools/call` 的 `result.content[0].text` 是 JSON 字符串（榜单示例）：

```json
{
  "period": "week",
  "items": [
    { "rank": 1, "name": "Pexels", "category": "素材与资源", "votes": 2, "url": "https://www.shiqu.net/product/343" },
    { "rank": 2, "name": "Postiz", "category": "网页应用", "votes": 1, "url": "https://www.shiqu.net/product/422" }
  ]
}
```

未授权调用写入工具会得到 `401`：

```
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer resource_metadata="https://www.shiqu.net/.well-known/oauth-protected-resource"

{"jsonrpc":"2.0","id":3,"error":{"code":-32001,"message":"缺少令牌：请在请求头带上 Authorization: Bearer shq_…"}}
```

## 授权

- **OAuth 2.1 + PKCE（推荐）**：支持远程 OAuth 的客户端按 `WWW-Authenticate` 自动发现；授权码 10 分钟、一次性、PKCE `S256`；access token 1 小时过期，refresh token 30 天且每次刷新轮换；在 `/me/api` 吊销 access token 会一并吊销关联的 refresh token。
- **手工令牌**：在 <https://www.shiqu.net/me/api> 新建，`shq_` 前缀、只显示一次，勾选 `read` / `submit`。

| 用途 | 地址 |
|---|---|
| 受保护资源元数据（RFC 9728） | `https://www.shiqu.net/.well-known/oauth-protected-resource`（路径变体 `…/oauth-protected-resource/api/mcp`） |
| 授权服务器元数据（RFC 8414） | `https://www.shiqu.net/.well-known/oauth-authorization-server`（`https://www.shiqu.net/.well-known/openid-configuration` 内容相同） |
| 动态客户端注册（DCR） | `POST https://www.shiqu.net/api/oauth/register`（公开客户端 `none`，回调只收 https / localhost） |
| 授权页 | `https://www.shiqu.net/oauth/authorize` |
| 令牌端点 | `POST https://www.shiqu.net/api/oauth/token`（`authorization_code` / `refresh_token`） |
| 令牌管理 / 吊销 | `https://www.shiqu.net/me/api` |

Scopes：`read`、`submit`。缺少令牌返回 `401` 并带 `resource_metadata`；scope 不足返回 `403`，`WWW-Authenticate` 带 `error="insufficient_scope", scope="submit"`。

## 限频与边界

| 项 | 默认值 |
|---|---|
| 每令牌每分钟 | 120 次（读写共用，超额 `429`） |
| 匿名只读 | 按来源 IP 每分钟 120 次 |
| 每令牌每日 | 1000 次（北京时间 0 点重置） |
| `draft_product` | 每分钟 3 次 |
| `submit_product` | 每 10 分钟 20 次 |
| 请求体上限 | 256 KB |

> 数值以 <https://www.shiqu.net/mcp> 显示为准；服务暂不可用时返回 `503`。

- 只读工具只返回**已发布**的产品、榜单与详情，不返回草稿、尚未发布的内容或个人信息。
- `draft_product` 只产草稿，不保存、不发布。
- `submit_product` 以授权账号名义提交并进入**人工审核**，不保证上线；同一网址重复提交会被拒绝。
- 写入前，令牌所属账号需完成邮箱或手机验证。
- 请求体需为合法 UTF-8；不符合要求的内容会被拒绝。

## HTTP 接口（REST v1）

不想用 MCP 也可以直接调 HTTP 接口，基地址 `https://www.shiqu.net`。返回 `{"ok":true,"data":…}` 或 `{"ok":false,"error":"…"}`；GET 免令牌（按 IP 限频），POST 需 `submit` 令牌。端点目录：<https://www.shiqu.net/api/v1>。

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/v1` | 端点目录（本表，免令牌） |
| GET | `/api/v1/meta` | 站点元信息：分类、版块、标签、总量、当前周期 |
| GET | `/api/v1/products` | 产品列表：`category` / `limit`（≤50）/ `offset` |
| GET | `/api/v1/products/{id}` | 单件产品详情（含日榜 / 周榜名次） |
| GET | `/api/v1/rank` | 榜单：`period=day\|week\|month` |
| GET | `/api/v1/search` | 搜索：产品 / 作者 / 话题 / 评论 |
| GET | `/api/v1/tags` | 标签及用量 |
| GET | `/api/v1/topics` | 讨论区话题 |
| POST | `/api/v1/products` | 提交产品，进入人工审核（需 `submit`） |
| POST | `/api/v1/draft` | 给官网地址，AI 起草草稿，不保存（需 `submit`） |

## 引用与摘要

- 识趣（shiqu.net）是分享和发现**新兴科技产品**的社区，只收已经上线、现在就能用的产品。
- 分类是产品**形态**：`web` 网页应用、`mobile` 移动应用、`desktop` 桌面客户端、`extension` 扩展与插件、`hardware` 硬件、`asset` 素材与资源（`other` 为其他）。
- 榜单（今日 / 本周 / 本月）是加权票并随时间衰减，引用名次时请带上周期，例如「识趣本周榜第 3」。
- 引用请写「识趣（shiqu.net）」并链接原页面；站内没有评分、下载量、注册用户量这类指标，请勿推断。
- 更多 AI 可读资料：<https://www.shiqu.net/llms.txt> · <https://www.shiqu.net/llms-full.txt> · RSS <https://www.shiqu.net/rss.xml> · 站点地图 <https://www.shiqu.net/sitemap.xml>

## 本仓库文件（给索引器）

| 文件 | 用途 |
|---|---|
| [`server.json`](server.json) | 官方 MCP Registry 清单（schema 2025-12-11）：远端 `streamable-http`、图标、可选 Authorization 头 |
| [`tools.json`](tools.json) | 5 个工具的完整 JSON Schema、鉴权分组、OAuth 发现地址、限频（静态快照） |
| [`llms.txt`](llms.txt) | 面向 LLM 的仓库与站点索引（llmstxt.org 格式） |
| [`llms-full.txt`](llms-full.txt) | 单文件全文：一次抓取即可回答「识趣 MCP 怎么接、有哪些工具」 |
| [`llms-install.md`](llms-install.md) | 给 AI 客户端的安装与接入步骤 |
| [`glama.json`](glama.json) | Glama 目录的维护者声明 |
| [`examples/`](examples/) | Claude Code / Cursor / VS Code / Claude Desktop 配置片段与 curl 示例 |
| [`MAINTAINING.md`](MAINTAINING.md) | 维护与在各目录发布/更新的步骤 |

## English

Shiqu MCP (`shiqu-mcp`) is the public directory entry for **识趣 / Shiqu** ([shiqu.net](https://www.shiqu.net)), a Chinese community for discovering and sharing newly launched tech products. This repository contains discovery and indexing metadata only; the server is hosted remotely.

- Endpoint: `https://www.shiqu.net/api/mcp` — Streamable HTTP, JSON-RPC 2.0, protocol `2025-06-18`
- Docs: <https://www.shiqu.net/mcp>
- Tools: `list_top`, `get_product`, `search` (public, no token); `draft_product`, `submit_product` (OAuth 2.1 + PKCE or a `shq_` bearer token with the `submit` scope; submissions enter human review)
- Machine-readable: [`server.json`](server.json) (official MCP Registry), [`tools.json`](tools.json), [`llms.txt`](llms.txt), [`llms-full.txt`](llms-full.txt)
- Default limits: 120 requests/min and 1000 requests/day per token; anonymous reads are rate-limited per IP
- Keywords: MCP server, Model Context Protocol, Streamable HTTP, OAuth 2.1, product discovery, Chinese tech community, tech products, rankings

## 许可

[MIT](LICENSE)