/**
 * 隐私扫描：构建产物与源码中不得出现真实凭据 / 个人路径 / 真实 gist id。
 * 允许明显占位：test-token、test-passphrase、example、xxxx、占位等。
 * 退出码：0 通过；1 命中。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(process.cwd());
const SCAN_DIRS = ['src', 'public', 'docs', 'scripts', 'dist'];
const EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.html', '.css', '.md', '.svg', '.txt', '.webmanifest', '.yml', '.yaml']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage', 'playwright-report', 'test-results', '.vite']);

const PATTERNS = [
  { name: 'GitHub classic token', re: /\bghp_[A-Za-z0-9]{20,}\b/ },
  { name: 'GitHub fine-grained token', re: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { name: 'Bearer 字面量', re: /Bearer\s+[A-Za-z0-9_\-]{20,}/ },
  { name: '个人绝对路径（工作区根）', re: /E:\\[^\\\s]+\\[^\\\s]+\\[^\\\s]+/ },
  { name: '个人绝对路径（用户目录）', re: /C:\\Users\\[A-Za-z0-9_-]+\\/i },
  { name: '疑似真实 gist id', re: /\bgist[:\s"']+[0-9a-f]{32}\b/i },
];

const ALLOWLIST = [/test-token/i, /test-passphrase/i, /example/i, /placeholder/i, /xxxx/i, /占位/];

function walk(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.name === '.DS_Store' || SKIP_DIRS.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile() && EXTS.has(extname(e.name))) out.push(p);
  }
}

function extname(name) {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

const files = [];
for (const d of SCAN_DIRS) walk(join(ROOT, d), files);
// 扫描脚本自身包含检测规则的字面量，不参与扫描
const selfPath = join(ROOT, 'scripts', 'privacy-scan.mjs');

const hits = [];
for (const f of files) {
  if (f === selfPath) continue;
  if (statSync(f).size > 3 * 1024 * 1024) continue;
  const text = readFileSync(f, 'utf8');
  const lines = text.split(/\r?\n/);
  for (const pat of PATTERNS) {
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? '';
      const m = pat.re.exec(line);
      if (!m) continue;
      if (ALLOWLIST.some((a) => a.test(m[0]))) continue;
      hits.push(`${relative(ROOT, f)}:${i + 1} [${pat.name}] ${m[0].slice(0, 24)}…`);
    }
  }
}

if (hits.length > 0) {
  console.error(`隐私扫描命中 ${hits.length} 处：`);
  for (const h of hits) console.error(` - ${h}`);
  process.exit(1);
}
console.log(`隐私扫描通过 ✅（扫描 ${files.length} 个文件）`);
