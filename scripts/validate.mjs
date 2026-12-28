#!/usr/bin/env node
/**
 * 校验本仓库的目录 / 索引文件是否自洽。
 *
 * 用法：
 *   node scripts/validate.mjs         # 离线校验（CI 跑这个）
 *   node scripts/validate.mjs --live  # 另外对照线上 /api/mcp 的 initialize 与 tools/list
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const live = process.argv.includes('--live');
const errors = [];
const fail = (msg) => errors.push(msg);

const EXPECTED_TOOLS = ['list_top', 'get_product', 'search', 'draft_product', 'submit_product'];
const PUBLIC_TOOLS = ['list_top', 'get_product', 'search'];
const AUTH_TOOLS = ['draft_product', 'submit_product'];
const ENDPOINT = 'https://www.shiqu.net/api/mcp';

const REQUIRED_FILES = [
  'README.md',
  'server.json',
  'tools.json',
  'glama.json',
  'llms.txt',
  'llms-full.txt',
  'llms-install.md',
  'LICENSE',
  'examples/claude-code.sh',
  'examples/cursor.mcp.json',
  'examples/vscode.mcp.json',
  'examples/claude-desktop.json',
  'examples/curl.sh',
];

async function readText(rel) {
  const file = path.join(root, rel);
  if (!existsSync(file)) {
    fail(`缺少文件：${rel}`);
    return null;
  }
  return readFile(file, 'utf8');
}

async function readJson(rel) {
  const text = await readText(rel);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    fail(`${rel} 不是合法 JSON：${error.message}`);
    return null;
  }
}

const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

const canonical = (value) => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical(value[k])]));
  }
  return value;
};

for (const rel of REQUIRED_FILES) {
  if (!existsSync(path.join(root, rel))) fail(`缺少文件：${rel}`);
}

const server = await readJson('server.json');
const toolsDoc = await readJson('tools.json');
const glama = await readJson('glama.json');

if (server) {
  if (!String(server.$schema ?? '').includes('2025-12-11/server.schema.json')) fail('server.json：$schema 应为 2025-12-11 版本');
  if (!/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/.test(String(server.name ?? ''))) fail('server.json：name 需为 reverse-DNS/name 形式');
  if (!server.description || [...server.description].length > 100) fail('server.json：description 必填且不超过 100 字');
  if (!server.version || typeof server.version !== 'string') fail('server.json：缺少 version');
  if (!server.title) fail('server.json：缺少 title');
  if (!server.repository?.url || !server.repository?.source) fail('server.json：repository 需含 url 与 source');
  if (!Array.isArray(server.remotes) || server.remotes.length === 0) fail('server.json：缺少 remotes');
  for (const remote of server.remotes ?? []) {
    if (!['streamable-http', 'sse'].includes(remote.type)) fail(`server.json：未知 remote type ${remote.type}`);
    if (!/^https?:\/\/\S+$/.test(String(remote.url ?? ''))) fail('server.json：remote.url 不是合法 URL');
    for (const header of remote.headers ?? []) {
      if (!header.name) fail('server.json：header 缺少 name');
      if (header.isSecret && header.isRequired === undefined) fail(`server.json：header ${header.name} 建议写明 isRequired`);
    }
  }
  if (!server.remotes?.some((r) => r.url === ENDPOINT)) fail(`server.json：remotes 里没有 ${ENDPOINT}`);
}

if (toolsDoc) {
  if (toolsDoc.endpoint !== ENDPOINT) fail(`tools.json：endpoint 应为 ${ENDPOINT}`);
  if (!sameSet(toolsDoc.tools?.map((t) => t.name) ?? [], EXPECTED_TOOLS)) fail('tools.json：工具名与线上 5 个工具不一致');
  if (!sameSet(toolsDoc.auth?.publicTools ?? [], PUBLIC_TOOLS)) fail('tools.json：publicTools 不一致');
  if (!sameSet(toolsDoc.auth?.authTools ?? [], AUTH_TOOLS)) fail('tools.json：authTools 不一致');
  for (const tool of toolsDoc.tools ?? []) {
    if (!tool.description) fail(`tools.json：${tool.name} 缺少 description`);
    if (tool.inputSchema?.type !== 'object') fail(`tools.json：${tool.name} 的 inputSchema.type 应为 object`);
  }
}

if (glama) {
  if (glama.$schema !== 'https://glama.ai/mcp/schemas/server.json') fail('glama.json：$schema 不对');
  if (!Array.isArray(glama.maintainers) || glama.maintainers.length === 0) fail('glama.json：缺少 maintainers');
}

for (const rel of ['examples/cursor.mcp.json', 'examples/vscode.mcp.json', 'examples/claude-desktop.json']) {
  const json = await readJson(rel);
  if (!json) continue;
  const entry = json.mcpServers?.shiqu ?? json.servers?.shiqu;
  if (!entry) fail(`${rel}：缺少 shiqu 配置项`);
  if (entry.url && entry.url !== ENDPOINT) fail(`${rel}：url 应为 ${ENDPOINT}`);
}

for (const rel of ['README.md', 'llms.txt', 'llms-full.txt', 'llms-install.md']) {
  const text = await readText(rel);
  if (text && !text.includes(ENDPOINT)) fail(`${rel}：未出现端点 ${ENDPOINT}`);
}

if (live) {
  const post = async (payload) => {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  try {
    const init = await post({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'shiqu-mcp-validate', version: '1.0' } },
    });
    if (init.result?.serverInfo?.name !== 'shiqu') fail(`线上 initialize：serverInfo.name 不是 shiqu（实际 ${init.result?.serverInfo?.name}）`);
    if (init.result?.protocolVersion !== '2025-06-18') fail(`线上 initialize：protocolVersion 不是 2025-06-18`);

    const list = await post({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    const liveTools = list.result?.tools ?? [];
    if (!sameSet(liveTools.map((t) => t.name), EXPECTED_TOOLS)) fail('线上 tools/list：工具名与 tools.json 不一致');
    const localTools = toolsDoc?.tools ?? [];
    for (const name of EXPECTED_TOOLS) {
      const a = canonical(localTools.find((t) => t.name === name));
      const b = canonical(liveTools.find((t) => t.name === name));
      if (JSON.stringify(a) !== JSON.stringify(b)) fail(`线上 tools/list：${name} 的 schema 与 tools.json 不一致，需要同步`);
    }
    console.log(`线上：initialize ok（serverInfo.version=${init.result?.serverInfo?.version}），tools/list ${liveTools.length} 个工具`);
  } catch (error) {
    fail(`线上校验失败：${error.message}`);
  }
}

if (errors.length) {
  console.error(`✗ 校验失败（${errors.length} 项）：`);
  for (const message of errors) console.error(`  - ${message}`);
  process.exit(1);
}
console.log(`✓ 校验通过：${REQUIRED_FILES.length} 个文件${live ? ' + 线上对照' : ''}`);