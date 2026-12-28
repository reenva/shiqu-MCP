#!/usr/bin/env sh
# 识趣 MCP（Claude Code）

# 只读：无需令牌；需要写入时首次调用会引导浏览器 OAuth 授权
claude mcp add --transport http shiqu https://www.shiqu.net/api/mcp

# 手工令牌（可读可写）：到 https://www.shiqu.net/me/api 创建带 submit 权限的令牌
# claude mcp add --transport http shiqu https://www.shiqu.net/api/mcp \
#   --header "Authorization: Bearer shq_你的令牌"

# 验证：claude mcp list；或在会话里问「识趣本周有什么新东西？」