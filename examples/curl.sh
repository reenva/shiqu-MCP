#!/usr/bin/env sh
# 识趣 MCP：curl 最小示例（只读工具不需要令牌）
set -eu

ENDPOINT="https://www.shiqu.net/api/mcp"

# 1. 握手
curl -s "$ENDPOINT" \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1.0"}}}'
echo

# 2. 工具清单
curl -s "$ENDPOINT" \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
echo

# 3. 查周榜前 3
curl -s "$ENDPOINT" \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_top","arguments":{"period":"week","limit":3}}}'
echo

# 4. 写入示例（需要 submit 令牌；没写会返回 401 + WWW-Authenticate 发现头）
# TOKEN="shq_你的令牌"
# curl -s "$ENDPOINT" \
#   -H 'content-type: application/json' \
#   -H "Authorization: Bearer $TOKEN" \
#   -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"draft_product","arguments":{"url":"https://example.com"}}}'