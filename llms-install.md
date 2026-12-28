# 识趣 MCP 接入说明（给 AI 助手）

识趣 MCP 是远程托管服务（Streamable HTTP），不需要安装本地包；只读工具不需要任何凭据。

- 端点：https://www.shiqu.net/api/mcp
- 传输：Streamable HTTP，POST JSON-RPC 2.0（`initialize`、`tools/list`、`tools/call`；`notifications/*` 返回 202）
- 协议版本：2025-06-18
- 文档：https://www.shiqu.net/mcp
- 工具 Schema：https://raw.githubusercontent.com/reenva/shiqu-MCP/main/tools.json

## 1. 添加 MCP 服务器

把远程 HTTP 服务器 `https://www.shiqu.net/api/mcp` 加到客户端：

- Claude Code：

  ```sh
  claude mcp add --transport http shiqu https://www.shiqu.net/api/mcp
  ```

- Cline（CLI 或 IDE 的远程服务器）：

  ```sh
  cline mcp add shiqu https://www.shiqu.net/api/mcp --transport streamableHttp --yes
  ```

  或在 Cline 的 MCP Servers → Remote Servers 添加 URL `https://www.shiqu.net/api/mcp`，Transport 选 `Streamable HTTP`；手动编辑 `cline_mcp_settings.json` 时使用 `"type": "streamableHttp"` 与 `"url"`。只读不需要 `headers`。

- Cursor、VS Code、Continue 等支持 `url` / `type: http` 的客户端：

  ```json
  {
    "mcpServers": {
      "shiqu": {
        "url": "https://www.shiqu.net/api/mcp"
      }
    }
  }
  ```

- 只支持 stdio 的客户端（如 Claude Desktop 配置文件），用 `mcp-remote` 桥接：

  ```json
  {
    "mcpServers": {
      "shiqu": {
        "command": "npx",
        "args": ["-y", "mcp-remote@0.20.0", "https://www.shiqu.net/api/mcp"]
      }
    }
  }
  ```

## 2. 只读工具：直接可用

`list_top`、`get_product`、`search` 无需令牌，无需登录。验证连通：

```sh
curl -s https://www.shiqu.net/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"agent","version":"1.0"}}}'
```

## 3. 写入工具：申请 submit 权限

`draft_product`、`submit_product` 需要 `submit` scope，两种方式任选其一：

1. **OAuth（推荐）**：直接调用写入工具，服务端返回 `401` 和
   `WWW-Authenticate: Bearer resource_metadata="https://www.shiqu.net/.well-known/oauth-protected-resource"`。
   按发现文档走 OAuth 2.1 + PKCE S256，在浏览器登录识趣并同意授权（access token 1 小时，refresh token 30 天轮换）。
2. **手工令牌**：让用户在 https://www.shiqu.net/me/api 新建带 `submit` 权限的令牌（`shq_` 开头，只显示一次），
   在请求头加 `Authorization: Bearer shq_…`。

## 4. 提交产品的顺序

1. 调用 `draft_product({ "url": "产品官网地址" })` 得到草稿（名称、描述、标签、LOGO）。
2. 把草稿给用户核对和修改；`category` 用 `/api/v1/meta` 里的产品形态 key（web / mobile / desktop / extension / hardware / asset）。
3. 用户确认后调用 `submit_product({ "name": "...", "category": "web", ... })`。
   提交进入人工审核，不保证上线；同一网址重复提交会被拒绝。

## 5. 注意事项

- 只读工具只返回已发布的产品与公开榜单。
- 默认限频：令牌 120 次/分钟、1000 次/天；匿名只读按 IP 120 次/分钟；`draft_product` 3 次/分钟；`submit_product` 20 次/10 分钟。
- 令牌所属账号需完成邮箱 / 手机验证才能写入。
- 请求体需为合法 UTF-8；编码不正确会被拒绝。
- 完整说明见 https://raw.githubusercontent.com/reenva/shiqu-MCP/main/llms-full.txt