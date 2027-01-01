#!/usr/bin/env node
/**
 * Pre-push gate for the public shiqu-mcp repository.
 *
 * Usage:
 *   node scripts/preflight.mjs --confirm-manual
 *
 * Runs every automated check used by the public-repository audit, then
 * requires --confirm-manual after the reviewer has checked the printed
 * manual checklist. Exits non-zero on any failure.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const confirmManual = process.argv.includes('--confirm-manual');
const failures = [];
const fail = (message) => failures.push(message);

const EXPECTED_FILES = [
  '.github/workflows/publish-registry.yml',
  '.github/workflows/validate.yml',
  '.gitignore',
  'LICENSE',
  'MAINTAINING.md',
  'README.md',
  'assets/icon-192.png',
  'assets/icon-400.png',
  'assets/logo-lockup.svg',
  'examples/claude-code.sh',
  'examples/claude-desktop.json',
  'examples/curl.sh',
  'examples/cursor.mcp.json',
  'examples/vscode.mcp.json',
  'glama.json',
  'llms-full.txt',
  'llms-install.md',
  'llms.txt',
  'scripts/preflight.mjs',
  'scripts/validate.mjs',
  'server.json',
  'tools.json',
];

const PUBLIC_URLS = [
  'https://www.shiqu.net/mcp',
  'https://www.shiqu.net/icon-192.png',
  'https://www.shiqu.net/llms.txt',
  'https://www.shiqu.net/api/v1',
  'https://www.shiqu.net/.well-known/oauth-protected-resource',
];

// SHA-256 of phrases that must not appear in public copy. They are stored
// as hashes so this checklist does not reintroduce the phrases themselves.
const PHRASE_HASHES = {
  2: [
    'f97de1b381d60005ed179a7a9ea8db38a89cbf44f754bbc8c08764baac8fc54f',
    '1d33f4ee76876cd0bb99c4fcd03eca8664b2bf54e7b7b14f6e4cccaeba74a12a',
    '907959311c1b7ddb587f200a7c82c1ea5c28618d4c6e3995d0b0ba51f396d0ba',
    'd768e8c77aa7d7e16beefda45618411eb8590954bae7c361d4612c95cdd83b3a',
    'da33dabcca6dd6c75e87c311b3c77db82742e260c17b377c6bf2942e9e93c96e',
    '9b974d5fa242bffc94661dc233dffed6b532edb9a36bdd5ec5729c4ce7ca8ff1',
    'ca60e6a388ebbe1def64136f814ccfb85c7756ef204fc883a9189067c44b8b2f',
    'bdac4e9ec536f39b378a75f73ef6690f4f63690998d076115d5b90d6bff05bce',
    '101573f333c662030a0de8cff8d96e2bf6adb8e13d96dc12fd9ded0b2405eaab',
    'e842a0ad3266aa2eb3e7dcd61f3c27444dde652d536277861ca4cd3f7cbc0be7',
    '6f225eb36d6d4e6a281fa9dc0a3374ad99d0b57c64e2e196a4680668dd26e3f9',
  ],
  3: [
    'e19796712f1cf0de97d54a6617d8e8fc4f451b195268cd9f149129c90bb959f0',
    'f211affe535c99b6b0696ceef722a3d8e4aa69d0dfa920f78ae5670f62a644b3',
    '3cffa9757b693b528a5eccc05460767aad597e2aa4dc2a02a09fd3c051626fa2',
    '30083b23a54cb3cb8667057af4bb4075f963780975a8d534eedaf4c46ac42f43',
    'abcd7f6085638921a934af72b70eff28ed1d1f89b1c4a7b67d6eb5e09006573d',
    '083719da404ac57eca0f36c1012510f7d8618fb289d27f9801eefb740653d10f',
    '2b2409be86f726e5879289d93a50774df7949907607e93c8c2083daf48c31cc5',
  ],
  4: [
    '33dae86d427fb05a48ef6631da44cf3e6a78a6e62b8749b5f4ed2aba19c915b8',
    '0466cc5fe2dcd4290ab52e3652ae1df0fdabd482f8956f0c55e827f204e7d4a0',
    'f68e7a25fa5e8e850adb8d45772013888bf04a6ef5070cc7bc6b93c08b7454e8',
    '49a3a4c80ab6e5c5afa3737d7a515b48ebb144d6f1f9cc8c743233a55ca4e398',
    'e1fa769b56d8245adfa8d58650e15d1f1bd51309f364a5f4210b35cf560dbc77',
    '8297781d655acca4046eb82be224797eeb9095f3c39c89f893452f36926ff612',
    'd261ea3d85afb633b752812ec53ba9078bf2f75eb5245e98eff57b89d1889383',
  ],
  5: [
    '83b087087a70329504437bbe8ece40ef47448015686186d039640197c4006e46',
    'eb85a3be973d5f79a61387edea564ddc484f3fe39c196c9aad64221fb095e9a9',
  ],
  6: [
    'f3c6093f5ac752fd1281adc8afecfb6eeca864459c79c37073203d300d3da6ae',
    '30b744fcdfb90f6d431cb05e3cfb47f30088501421fa44b9a59fd2b0b2d7ddf0',
  ],
};

const PHRASE_SETS = Object.fromEntries(
  Object.entries(PHRASE_HASHES).map(([len, hashes]) => [Number(len), new Set(hashes)]),
);
const PHRASE_LENGTHS = Object.keys(PHRASE_SETS).map(Number).sort((a, b) => a - b);

const sha256 = (value) => createHash('sha256').update(value, 'utf8').digest('hex');

const SECRET_PREFIXES = [
  'gh' + 'p_',
  'github_' + 'pat_',
  'AK' + 'IA',
  'AI' + 'za',
  'xo' + 'xb-',
  'sh' + 'q_',
];

const SENSITIVE_RULES = [
  {
    name: '邮箱地址',
    re: new RegExp('[A-Za-z0-9._%+-]+' + '@' + '[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', 'g'),
  },
  { name: '本机绝对路径', re: /[A-Za-z]:\\|\/Users\/|\/home\//g },
  { name: '私钥标记', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  {
    name: '疑似真实令牌',
    re: new RegExp(
      '(?:' +
        [SECRET_PREFIXES[0] + '[A-Za-z0-9]{20,}', SECRET_PREFIXES[1] + '[A-Za-z0-9_]{20,}', SECRET_PREFIXES[2] + '[0-9A-Z]{16}', SECRET_PREFIXES[3] + '[0-9A-Za-z_-]{30,}', SECRET_PREFIXES[4] + '[A-Za-z0-9-]{10,}', SECRET_PREFIXES[5] + '[A-Za-z0-9_-]{8,}'].join('|') +
        ')',
      'g',
    ),
  },
  {
    name: '内网 IP',
    re: /(?<![\d.])(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)/g,
  },
  { name: '手机号', re: /(?<!\d)1[3-9]\d{9}(?!\d)/g },
  {
    name: '凭据赋值',
    re: new RegExp(
      '(?:pass' + 'word|passwd|sec' + 'ret|api[_-]?key|access[_-]?token)\\s*[:=]\\s*["\']?[A-Za-z0-9_\\-]{8,}',
      'gi',
    ),
  },
  {
    name: '对话或系统残留标记',
    re: new RegExp(
      '(?:' +
        ['system-' + 'reminder', 'DOU' + 'BAO_[A-Z_]+', 'conversation' + '_id', 'open' + '_id', 'message' + '_id', 'agent' + '_mode'].join('|') +
        ')',
      'g',
    ),
  },
];

const TEXT_EXTENSIONS = new Set(['.md', '.txt', '.json', '.mjs', '.js', '.yml', '.yaml', '.sh', '.svg', '']);
const isTextFile = (rel) => TEXT_EXTENSIONS.has(path.extname(rel).toLowerCase());

const run = (command, args) =>
  spawnSync(command, args, { cwd: root, encoding: 'utf8', env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'] });

const git = (args) => {
  const result = run('git', args);
  if (result.status !== 0) {
    fail(`git ${args.join(' ')} 失败：${(result.stderr || result.stdout || '').trim() || `exit ${result.status}`}`);
    return '';
  }
  return (result.stdout || '').trim();
};

const walkFiles = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(abs));
    else out.push(abs);
  }
  return out;
};

const textFiles = [];
const fileContents = new Map();

for (const rel of EXPECTED_FILES) {
  const abs = path.join(root, rel);
  if (!existsSync(abs) || !statSync(abs).isFile()) {
    fail(`缺少文件：${rel}`);
    continue;
  }
  if (isTextFile(rel)) {
    const content = readFileSync(abs, 'utf8');
    fileContents.set(rel, content);
    textFiles.push(rel);
  }
}

// 1. File inventory (tracked files must match the allow-list exactly).
const tracked = git(['ls-files', '-z']).split('\0').filter(Boolean).sort();
const expectedSorted = [...EXPECTED_FILES].sort();
if (tracked.join('\n') !== expectedSorted.join('\n')) {
  const extra = tracked.filter((f) => !EXPECTED_FILES.includes(f));
  const missing = EXPECTED_FILES.filter((f) => !tracked.includes(f));
  if (extra.length) fail(`存在清单外文件：${extra.join(', ')}`);
  if (missing.length) fail(`缺少清单内文件：${missing.join(', ')}`);
} else {
  console.log(`✓ 文件清单：${EXPECTED_FILES.length} 个，无多余文件`);
}

// 2. JSON validity.
let jsonOk = true;
for (const rel of textFiles.filter((f) => f.endsWith('.json'))) {
  try {
    JSON.parse(fileContents.get(rel));
  } catch (error) {
    jsonOk = false;
    fail(`${rel} 不是合法 JSON：${error.message}`);
  }
}
if (jsonOk) console.log('✓ JSON 解析：全部合法');

// 3. Sensitive information scan.
let sensitiveHits = 0;
let placeholderCount = 0;
const shqPrefix = 'sh' + 'q_';
for (const rel of textFiles) {
  const content = fileContents.get(rel);
  placeholderCount += (content.match(new RegExp(shqPrefix, 'g')) || []).length;
  const lines = content.split('\n');
  for (const rule of SENSITIVE_RULES) {
    for (let index = 0; index < lines.length; index += 1) {
      rule.re.lastIndex = 0;
      if (rule.re.test(lines[index])) {
        sensitiveHits += 1;
        fail(`${rel}:${index + 1} 命中敏感信息检查项「${rule.name}」`);
      }
    }
  }
}
if (sensitiveHits === 0) {
  console.log(`✓ 敏感信息扫描：0 命中（占位前缀 ${shqPrefix} 共 ${placeholderCount} 处）`);
}

// 4. Prohibited public-copy phrase scan (hash comparison).
let phraseHits = 0;
for (const rel of textFiles) {
  const content = fileContents.get(rel);
  const found = [];
  for (const len of PHRASE_LENGTHS) {
    const hashes = PHRASE_SETS[len];
    for (let offset = 0; offset + len <= content.length; offset += 1) {
      if (hashes.has(sha256(content.slice(offset, offset + len)))) {
        found.push(offset);
      }
    }
  }
  if (found.length) {
    phraseHits += found.length;
    fail(`${rel} 命中 ${found.length} 处禁止短语（偏移：${found.slice(0, 8).join(', ')}）`);
  }
}
if (phraseHits === 0) console.log('✓ 禁止短语扫描：0 命中（哈希比对）');

// 5. Asset metadata / active-content checks.
for (const icon of ['assets/icon-192.png', 'assets/icon-400.png']) {
  const pngPath = path.join(root, icon);
  if (existsSync(pngPath)) {
    try {
      const buffer = readFileSync(pngPath);
      const allowed = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'pHYs', 'iCCP']);
      const chunks = [];
      let offset = 8;
      while (offset + 12 <= buffer.length) {
        const length = buffer.readUInt32BE(offset);
        const type = buffer.toString('ascii', offset + 4, offset + 8);
        chunks.push(type);
        if (!allowed.has(type)) fail(`${icon} 含非预期块：${type}`);
        offset += 12 + length;
      }
      if (chunks[0] !== 'IHDR' || chunks.at(-1) !== 'IEND') fail(`${icon} 首尾块不是 IHDR / IEND`);
      if (chunks.some((t) => t === 'tEXt' || t === 'iTXt' || t === 'zTXt' || t === 'eXIf' || t === 'tIME')) {
        fail(`${icon} 含文本或时间元数据块`);
      }
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      if (icon.endsWith('icon-192.png') && (width !== 192 || height !== 192)) {
        fail(`${icon} 尺寸应为 192×192（实际 ${width}×${height}）`);
      }
      if (icon.endsWith('icon-400.png') && (width !== 400 || height !== 400)) {
        fail(`${icon} 尺寸应为 400×400（实际 ${width}×${height}）`);
      }
      console.log(`✓ PNG 检查 ${icon}：${width}×${height}，${chunks.join(' / ')}`);
    } catch (error) {
      fail(`${icon} 读取失败：${error.message}`);
    }
  }
}

const svgPath = path.join(root, 'assets/logo-lockup.svg');
if (existsSync(svgPath)) {
  const svg = readFileSync(svgPath, 'utf8');
  const risky = [
    ['<script', /<script\b/i],
    ['事件属性', /\son[a-z]+\s*=/i],
    ['href 属性', /\bhref\s*=/i],
    ['xlink', /xlink:/i],
    ['实体声明', /<!ENTITY/i],
    ['注释', /<!--/],
    ['javascript 协议', /javascript:/i],
    ['foreignObject', /<foreignObject/i],
  ];
  for (const [name, re] of risky) {
    if (re.test(svg)) fail(`assets/logo-lockup.svg 含需处理的${name}`);
  }
  console.log('✓ SVG 检查：无脚本、事件、外链、注释或实体声明');
}

// 6. Offline + live contract validation.
const validateOffline = run(process.execPath, ['scripts/validate.mjs']);
if (validateOffline.status !== 0) {
  fail(`validate.mjs 离线校验失败：${(validateOffline.stderr || validateOffline.stdout || '').trim()}`);
} else {
  console.log('✓ validate.mjs 离线：通过');
}

const validateLive = run(process.execPath, ['scripts/validate.mjs', '--live']);
if (validateLive.status !== 0) {
  fail(`validate.mjs --live 失败：${(validateLive.stderr || validateLive.stdout || '').trim()}`);
} else {
  const summary = (validateLive.stdout || '').trim().split('\n').filter(Boolean).at(-1);
  console.log(`✓ validate.mjs 线上：${summary || '通过'}`);
}

// 7. Public URL reachability.
let urlOk = 0;
for (const url of PUBLIC_URLS) {
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status >= 200 && response.status < 400) urlOk += 1;
    else fail(`公开地址返回 HTTP ${response.status}：${url}`);
  } catch (error) {
    fail(`公开地址不可达：${url}（${error.message}）`);
  }
}
if (urlOk === PUBLIC_URLS.length) console.log(`✓ 公开地址可达：${urlOk}/${PUBLIC_URLS.length}`);

// 8. Git metadata / history hygiene.
const status = git(['status', '--porcelain=v1', '--ignored']);
if (status !== '') fail(`工作区不干净：\n${status}`);

const commitCount = git(['rev-list', '--count', '--all']);
if (commitCount !== '1') fail(`提交数量应为 1，实际为 ${commitCount || '未知'}`);

const headLine = git(['rev-list', '--parents', '-n', '1', 'HEAD']);
const headParts = headLine.split(/\s+/).filter(Boolean);
if (headParts.length !== 1) fail(`HEAD 应为无父提交的根提交（实际 ${headParts.length} 个节点）`);

const meta = git(['log', '-1', '--format=%an%x00%ae%x00%cn%x00%ce%x00%s']).split('\0');
const [authorName, authorEmail, committerName, committerEmail, subject] = meta;
const noreplyPattern = /^(?:\d+\+)?[A-Za-z0-9-]+@users\.noreply\.github\.com$/;
if (authorName !== 'reenva' || committerName !== 'reenva') {
  fail(`提交作者/提交者名称应为 reenva（实际 ${authorName} / ${committerName}）`);
}
if (!noreplyPattern.test(authorEmail || '') || !noreplyPattern.test(committerEmail || '')) {
  fail('提交作者/提交者邮箱应为 GitHub noreply 地址');
}
if (!subject) fail('提交信息为空');

const refs = git(['for-each-ref', '--format=%(refname)']).split('\n').filter(Boolean);
if (refs.join(',') !== 'refs/heads/main') fail(`引用应仅有 refs/heads/main（实际：${refs.join(', ') || '无'}）`);

const reflogDir = path.join(root, '.git', 'logs');
if (existsSync(reflogDir)) {
  const reflogFiles = walkFiles(reflogDir);
  const totalBytes = reflogFiles.reduce((sum, file) => sum + statSync(file).size, 0);
  if (totalBytes > 0) fail(`reflog 仍有 ${totalBytes} 字节记录`);
}

for (const rel of ['COMMIT_EDITMSG', 'objects/info/commit-graph', 'NOTES', 'shallow']) {
  if (existsSync(path.join(root, '.git', rel))) fail(`存在不应保留的 Git 文件：.git/${rel}`);
}

const fsck = run('git', ['fsck', '--full', '--unreachable', '--dangling', '--no-reflogs']);
const fsckOutput = `${fsck.stdout || ''}${fsck.stderr || ''}`.trim();
if (fsck.status !== 0 || fsckOutput !== '') {
  fail(`git fsck 未通过：${fsckOutput || `exit ${fsck.status}`}`);
}

const countObjects = run('git', ['count-objects', '-v']);
const countOutput = countObjects.stdout || '';
for (const key of ['garbage', 'size-garbage', 'prune-packable']) {
  const match = countOutput.match(new RegExp(`^${key}:\\s*(\\d+)$`, 'm'));
  if (match && Number(match[1]) !== 0) fail(`git count-objects ${key} 不为 0`);
}

const config = existsSync(path.join(root, '.git', 'config')) ? readFileSync(path.join(root, '.git', 'config'), 'utf8') : '';
if (/(?:extraheader|oauth|bearer|pass(?:word|wd))/i.test(config)) {
  fail('.git/config 疑似含有凭据相关配置');
}
const originUrl = git(['remote', 'get-url', 'origin']);
if (originUrl !== 'https://github.com/reenva/shiqu-MCP.git') {
  fail(`origin 地址不符合预期：${originUrl}`);
}
if (failures.length === 0) {
  console.log(`✓ Git 检查：单根提交 ${headParts[0]}；noreply 身份；引用与 reflog 干净；fsck 无异常；配置无凭据`);
}

// 9. Manual confirmation checklist.
const MANUAL_ITEMS = [
  '逐文件复核 README、llms*、MAINTAINING 与 JSON 描述：只描述公开接口行为，不出现服务端实现、管理视角或配置项类表述。',
  '确认工作区与提交中没有真实令牌、账号、邮箱、本机路径、私有项目名或对话记录；自动扫描之外的语义残留也需人工排除。',
  '确认素材为公开站点版本，PNG / SVG 无文本元数据、脚本、事件或注释；替换素材时复核。',
  '首次推送前确认远端为空仓；推送后核对远端 Description、Homepage、Topics 与仓库内链接可达。',
  'tools.json 中来自线上 tools/list 的原文必须与线上逐字一致；如需改写表述，先改线上服务并部署生效，再同步本地文件。',
  '如通过 GitHub REST API 推送，确认只创建一个无父提交的单 commit，作者与提交者均为 noreply 身份。',
];

if (failures.length) {
  console.error(`✗ 推送前必检失败（${failures.length} 项）：`);
  for (const message of failures) console.error(`  - ${message}`);
}

if (!confirmManual) {
  console.error('\n人工必检项（逐项确认后加 --confirm-manual 重跑）：');
  for (const item of MANUAL_ITEMS) console.error(`  [ ] ${item}`);
  process.exitCode = 1;
} else if (failures.length) {
  process.exitCode = 1;
} else {
  console.log('✓ 推送前必检全部通过（自动检查 + 人工确认）');
}