#!/usr/bin/env node
// verify-invariants.mjs — UI Design Hub 多模型防漂移确定性门禁
// 零外部依赖（仅 Node 内置模块），Node 24+ ESM。
// 规则来源：RFC-CLAUDE-DESIGN §7–§8（I1–I8）+ RFC-CODEX-ENGINEERING §5.1（V01–V06）。
//
// 用法：
//   node scripts/verify-invariants.mjs [--target <dir>] [--files a,b] [--files-from -] [--json]
// 退出码：0 通过 / 1 存在阻断级违规 / 2 参数或环境错误

import { readFileSync, existsSync, statSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { resolve, relative, join, dirname, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MAX_ITEMS = 50;
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.svelte', '.css', '.html']);
const MARKUP_EXTS = new Set(['.vue', '.svelte', '.html']);
const JS_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const EXCLUDED_DIRS = ['node_modules', 'dist', 'build', '.git', '__snapshots__', 'coverage'];

// —— 受管变量内置清单（无 registry 快照时的兜底，对齐 RFC-FINAL §1.2 / RFC-CLAUDE §4.2）——
const COLOR_KEYS = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6', 'chart-7', 'chart-8',
  'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent',
  'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring',
  'brand', 'brand-foreground', 'success', 'success-foreground', 'warning', 'warning-foreground',
  'info', 'info-foreground', 'surface-sunken', 'overlay',
  'shade-ink', 'shade-soft', 'shade-clear',
];
const OTHER_KEYS = [
  'radius', 'surface-border-width', 'surface-shadow-sm', 'surface-shadow-md', 'surface-shadow-lg',
  'surface-blur', 'surface-texture', 'surface-card-alpha',
  'density-unit', 'density-control-sm', 'density-control-md', 'density-control-lg', 'density-text-base',
  'density-leading', 'density-row', 'density-icon',
  'typo-body', 'typo-heading', 'typo-mono', 'typo-numeric', 'typo-scale-ratio', 'typo-weight-heading',
  'typo-weight-body', 'typo-weight-strong', 'typo-tracking-heading',
  'base-z-dropdown', 'base-z-sticky', 'base-z-modal', 'base-z-toast', 'base-duration-hover',
  'base-duration-press', 'base-duration-enter', 'base-ease-out', 'base-touch-min', 'base-icon-stroke',
];
export const BUILTIN_REGISTRY = new Set([...COLOR_KEYS, ...OTHER_KEYS].map((k) => `--${k}`));

// 默认对比度校验对（前景, 背景）；registry 快照中若声明 contrastPairs 则以快照为准
const DEFAULT_PAIRS = [
  ['foreground', 'background'], ['card-foreground', 'card'], ['popover-foreground', 'popover'],
  ['primary-foreground', 'primary'], ['secondary-foreground', 'secondary'],
  ['muted-foreground', 'background'], ['muted-foreground', 'muted'], ['muted-foreground', 'card'],
  ['accent-foreground', 'accent'], ['destructive-foreground', 'destructive'],
  ['brand-foreground', 'brand'], ['success-foreground', 'success'], ['warning-foreground', 'warning'],
  ['info-foreground', 'info'], ['sidebar-foreground', 'sidebar'],
  ['sidebar-primary-foreground', 'sidebar-primary'], ['sidebar-accent-foreground', 'sidebar-accent'],
];

const BLACKLIST_DEPS = [/^antd$/, /^@ant-design\//, /^@mui\//, /^react-icons$/, /^@heroicons\//];

const PALETTE_NAMES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const COLOR_UTILS = 'bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|fill|stroke|from|to|via|outline|divide|decoration|accent|caret|placeholder|shadow';
const RE_PALETTE_CLASS = new RegExp(`(?<![\\w-])(?:${COLOR_UTILS})-(?:(?:${PALETTE_NAMES})-(?:50|[1-9]00|950)|white|black)(?:\\/\\d+)?(?![\\w-])`, 'g');
const RE_ARBITRARY = /(?<![\w-])(-?[a-z][a-z0-9-]*?)-\[([^\]\s]+)\]/g;
const ARB_ALWAYS = /^(?:text|font|leading|tracking|rounded(?:-[trblse]{1,2})?|shadow|drop-shadow|p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|space-[xy]|h|min-h|max-h|size)$/;
const RE_DARK_COLOR = new RegExp(`(?<![\\w-])dark:(?:[\\w-]+:)*(?:${COLOR_UTILS}|from|to|via)-[\\w\\[\\]#/.()-]+`, 'g');
const RE_HEX = /(?<![\w&#-])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const RE_COLOR_FN = /(?<![\w-])(rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/gi;
const RE_CSS_GRADIENT = /(?<![\w-])(?:repeating-)?(?:linear|radial|conic)-gradient\(/i;
const VISUAL_STYLE_PROPS = /^(?:color|background|background-color|background-image|border|border-color|border-[a-z]+-color|border-radius|box-shadow|text-shadow|font|font-family|font-size|fill|stroke|outline|outline-color|filter|backdrop-filter)$/;

// ———————————————————————————————— 特效展示层有界豁免 ————————————————————————————————
//
// Craft Lab 100 的特效展示层必须直接写渐变 / 多重阴影 / 运行时局部变量，无法用现有 Token 表达。
// 豁免只登记在本文件：被扫描文件里的任何注释或声明都不能自我豁免。同时满足以下条件才放行：
//   1. 文件：Hub 自身仓库内的精确路径（其他工程的同名路径不命中）；
//   2. 位置：声明所在规则的每一个选择器都逐字登记（侧栏 / 导航 / 按钮等界面外壳不登记，照常拦截）；
//   3. 取值：只由 Token 变量、color-mix 与几何参数构成（见 isTokenDerived），裸色照报 V01、命名色不放行；
//   4. 变量：只认逐个登记的名字，不按前缀放行；受管变量重定义照报 V04。
// 命中数写入报告的 exemptions（文本输出为 EXEMPT 行），扩充清单必须改本文件并走评审。
const HUB_ROOT = realpathSync(join(import.meta.dirname, '..'));
export const EFFECT_LAYERS = {
  'showroom/src/styles/living.css': {
    // 本文件可定义并引用：材质 / 阴影 / 圆角槽位，以及 @property 动画角度
    defines: ['--lv-gap', '--lv-radius', '--lv-clay', '--lv-lift', '--lv-angle', '--lv-sh-glow', '--lv-sh-inner', '--lv-sh-depth', '--lv-sh-mat'],
    // 仅可引用：由 runtime.tsx / Hero / Home / TermWall 注入，或由 materials.css 定义
    refs: ['--lv-sy', '--lv-cx', '--lv-cy', '--lv-mx', '--lv-my', '--lv-rx', '--lv-ry', '--lv-bx', '--lv-by', '--lv-ix', '--lv-iy',
      '--lv-progress', '--rate', '--k', '--i', '--wall-columns', '--sr-edge'],
    gradients: [
      // 背景层
      '.lv-bg::before', '.dark .lv-bg::before', '.lv-bg > .lv-bg-glass',
      '[data-fx-aurora] .lv-bg > .lv-bg-aurora', '[data-fx-mesh] .lv-bg > .lv-bg-mesh', '[data-fx-dotgrid] .lv-bg > .lv-bg-dots',
      '[data-fx-halftone] .lv-bg > .lv-bg-halftone', '[data-fx-duotone] .lv-bg > .lv-bg-duo', '[data-fx-cursor-gradient] .lv-bg > .lv-bg-cursor',
      '.lv-pblur > i:nth-child(1)', '.lv-pblur > i:nth-child(2)', '.lv-pblur > i:nth-child(3)', '.lv-pblur > i:nth-child(4)',
      '.lv-zone-alt',
      // 材质 / 边框 / 光泽槽
      '[data-fx-liquid-glass] .lv-card', '.lv-card::before', '[data-fx-gradient-border] .lv-card::before', '[data-fx-border-beam] .lv-card::before',
      '[data-fx-spotlight] .lv-card::after', '[data-fx-specular] .lv-card::after',
      // 滚动 / 点击 / 文字 / 骨架 / 网格
      '[data-fx-scroll-progress] .lv-progress', '.lv-impact.is-on', '[data-fx-gradient-text] .lv-title-text', '[data-fx-marquee] .lv-marquee',
      '.lv-skel', '[data-fx-fluid-grid] .lv-wall::before',
    ],
    shadows: [
      '.lv-card', '[data-fx-island] .lv-nav::after', '[data-fx-glow] .lv-btn-solid', '[data-fx-brutal] .lv-btn',
      '[data-fx-chroma] .lv-title', '[data-fx-chroma] .lv-h', '[data-fx-chroma] .lv-num', '[data-fx-chroma] .lv-art',
    ],
    // 流体展示标题：仅限 clamp()
    displayType: ['.lv-title', '[data-fx-asymmetric] .lv-title'],
  },
};

// 取值白名单：渐变 / 阴影 / 遮罩语法用到的标识符。命名色、未知函数、转义序列一律不在内 → 不豁免
const EFFECT_WORDS = new Set(('var calc color-mix in oklch transparent inset drop-shadow clamp '
  + 'linear-gradient radial-gradient conic-gradient repeating-linear-gradient repeating-conic-gradient '
  + 'from at to top bottom left right center circle ellipse no-repeat content-box exclude '
  + 'px rem em vw vh deg').split(' '));

/** 值是否只由 Token 变量、color-mix 与几何参数构成；裸 black / white 只允许出现在 color-mix 内，或作为 mask 的不透明度 */
export function isTokenDerived(prop, value) {
  if (/[^\w\s.,%()/*+-]/.test(value)) return false; // 引号、反斜杠、#、!important 等
  const v = value.replace(/--[\w-]+/g, ' ');
  const words = v.match(/[a-z][a-z-]*/gi) || [];
  const mono = /^(?:black|white)$/;
  if (!words.every((w) => EFFECT_WORDS.has(w) || mono.test(w))) return false;
  if (/^(?:-webkit-)?mask(?:-image)?$/.test(prop)) return true;
  let rest = v, prev;
  do { prev = rest; rest = rest.replace(/(?<![\w-])color-mix\((?:[^()]|\([^()]*\))*\)/g, ' '); } while (rest !== prev);
  return !/(?<![\w-])(?:black|white)(?![\w-])/.test(rest);
}

/** 返回 (pos) => 该位置所属规则的选择器列表。嵌套规则、无规则，或存在任何解析歧义时返回空数组（按未登记处理） */
export function selectorLookup(css) {
  const none = () => [];
  if (/[\r\f\0]/.test(css)) return none;
  const rules = [], stack = [];
  let head = 0, depth = 0; // depth：() 与 [] 的嵌套层数，其中的花括号不是规则边界
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '\\') i++;
    else if (c === '"' || c === "'") {
      while (++i < css.length && css[i] !== c) {
        if (css[i] === '\n') return none;
        if (css[i] === '\\') i++;
      }
    } else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') { if (--depth < 0) return none; }
    else if (c === '{' || c === '}') {
      if (depth) return none;
      if (c === '{') stack.push({ start: i, prelude: css.slice(head, i).trim().replace(/\s+/g, ' ') });
      else {
        const top = stack.pop();
        if (!top) return none;
        const plain = [top, ...stack].filter((b) => !b.prelude.startsWith('@'));
        const direct = plain.length === 1 && plain[0] === top;
        rules.push({ start: top.start, end: i, selectors: direct ? top.prelude.split(',').map((x) => x.trim()) : [] });
      }
      head = i + 1;
    } else if (c === ';') head = i + 1;
  }
  if (stack.length || depth) return none;
  // rules 按闭合顺序排列，第一个包含 pos 的就是最内层
  return (pos) => rules.find((r) => pos > r.start && pos < r.end)?.selectors ?? [];
}

function effectPolicy(ctx, relPath) {
  if (!ctx.target) return null;
  const abs = resolve(realpathSync(ctx.target), relPath);
  const key = Object.keys(EFFECT_LAYERS).find((k) => join(HUB_ROOT, k) === abs);
  return key ? EFFECT_LAYERS[key] : null;
}

// ———————————————————————————————— 颜色与对比度 ————————————————————————————————

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** 解析颜色字面量为 { r,g,b（线性 sRGB 0..1）, alpha }；无法解析返回 null */
export function parseColor(input) {
  const s = String(input).trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { r: srgbToLinear(n(0)), g: srgbToLinear(n(2)), b: srgbToLinear(n(4)), alpha: h.length === 8 ? n(6) : 1 };
  }
  m = s.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const pct = (v, scale) => (v.endsWith('%') ? (parseFloat(v) / 100) * scale : parseFloat(v));
    const L = pct(m[1], 1), C = pct(m[2], 0.4), H = (parseFloat(m[3]) * Math.PI) / 180;
    const alpha = m[4] ? pct(m[4], 1) : 1;
    const a = C * Math.cos(H), b = C * Math.sin(H);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l3 = l_ ** 3, m3 = m_ ** 3, s3 = s_ ** 3;
    const clip = (v) => Math.min(1, Math.max(0, v));
    return {
      r: clip(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3),
      g: clip(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3),
      b: clip(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3),
      alpha,
    };
  }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const ch = (v) => srgbToLinear(Math.min(255, parseFloat(v)) / 255);
    const alpha = m[4] ? (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : 1;
    return { r: ch(m[1]), g: ch(m[2]), b: ch(m[3]), alpha };
  }
  if (s === 'white') return { r: 1, g: 1, b: 1, alpha: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, alpha: 1 };
  return null;
}

export const relativeLuminance = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** WCAG 2.2 对比度（未舍入） */
export function contrastRatio(fg, bg) {
  const a = typeof fg === 'string' ? parseColor(fg) : fg;
  const b = typeof bg === 'string' ? parseColor(bg) : bg;
  if (!a || !b) return null;
  const l1 = relativeLuminance(a), l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// ———————————————————————————————— 词法工具 ————————————————————————————————

const blank = (str) => str.replace(/[^\n]/g, ' ');

// 先匹配字符串与无引号 url()：其中的 /* 不是注释，否则 content:"/*" 可以藏住后续声明
const RE_CSS_COMMENT = /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|url\(\s*(?!["'\s])(?:\\[\s\S]|[^)\\])*\)|\/\*[\s\S]*?\*\//gi;

/** 抹掉 CSS 注释（保留行列位置） */
export function stripCssComments(src) {
  return src.replace(RE_CSS_COMMENT, (x) => (x.startsWith('/*') ? blank(x) : x));
}

/** 抹掉 JS/TS 注释，保留字符串内容与行列位置 */
export function stripJsComments(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c) {
        if (src[j] === '\\') j++;
        else if (c !== '`' && src[j] === '\n') break;
        j++;
      }
      out += src.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && d === '/') {
      const j = src.indexOf('\n', i);
      const end = j === -1 ? n : j;
      out += blank(src.slice(i, end));
      i = end;
    } else if (c === '/' && d === '*') {
      const j = src.indexOf('*/', i + 2);
      const end = j === -1 ? n : j + 2;
      out += blank(src.slice(i, end));
      i = end;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** 按文件类型抹注释；返回 { code, cssRanges }，cssRanges 为可做声明级解析的 CSS 片段区间 */
export function prepareSource(src, ext) {
  if (ext === '.css') return { code: stripCssComments(src), cssRanges: [[0, src.length]] };
  if (JS_EXTS.has(ext)) return { code: stripJsComments(src), cssRanges: [] };
  // .vue / .svelte / .html
  let code = src.replace(/<!--[\s\S]*?-->/g, blank);
  const cssRanges = [];
  code = code.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (_, a, body, z) => a + stripJsComments(body) + z);
  code = code.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, a, body, z) => a + stripCssComments(body) + z);
  const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = re.exec(code))) {
    const start = m.index + m[0].indexOf('>') + 1;
    cssRanges.push([start, start + m[1].length]);
  }
  return { code, cssRanges };
}

function lineIndex(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1);
  return (pos) => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= pos) lo = mid; else hi = mid - 1;
    }
    return { line: lo + 1, column: pos - starts[lo] + 1 };
  };
}

/** 枚举 CSS 声明：{ prop, value, valueStart, start } */
export function cssDeclarations(css, offset = 0) {
  const out = [];
  const re = /(^|[{;])(\s*)(--[\w-]+|-?[a-zA-Z][\w-]*)\s*:([^;{}]*)(?=[;}]|$)/g;
  let m;
  while ((m = re.exec(css))) {
    const start = offset + m.index + m[1].length + m[2].length;
    const valueStart = offset + m.index + m[0].length - m[4].length;
    out.push({ prop: m[3].toLowerCase(), value: m[4], start, valueStart });
    re.lastIndex = m.index + m[0].length;
  }
  return out;
}

/** 解析 CSS 规则块：返回 [{ selector, body }]（仅一层，足够解析 tokens.css 的 :root / .dark） */
export function cssBlocks(css) {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) out.push({ selector: m[1].trim(), body: m[2] });
  return out;
}

const stripUrls = (v) => v.replace(/url\([^)]*\)/gi, (x) => ' '.repeat(x.length));
const isVarOnly = (v) => /^\s*(?:var\(--[\w-]+(?:\s*,\s*[^()]*)?\)|calc\([^#]*var\(--[\w-]+\)[^#]*\))\s*(?:!important)?\s*$/i.test(v);
const SAFE_KEYWORDS = /^\s*(?:none|inherit|initial|unset|revert|currentcolor|transparent|0)\s*(?:!important)?\s*$/i;

// ———————————————————————————————— 上下文加载 ————————————————————————————————

class EnvError extends Error {}

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new EnvError(`${label} 无法解析为 JSON：${path}（${e.message}）`);
  }
}
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const toPosix = (p) => p.split(sep).join('/');

function collectVarNames(node, acc) {
  if (typeof node === 'string') {
    if (/^--[a-z0-9][\w-]*$/i.test(node)) acc.add(node);
  } else if (Array.isArray(node)) node.forEach((x) => collectVarNames(x, acc));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (/^--[a-z0-9][\w-]*$/i.test(k)) acc.add(k);
      collectVarNames(v, acc);
    }
  }
  return acc;
}

function collectContrastPairs(reg) {
  const arr = reg?.contrastPairs || reg?.contrast_pairs || reg?.contrast?.pairs || reg?.contrast;
  if (!Array.isArray(arr)) return null;
  const pairs = [];
  for (const p of arr) {
    const fg = p.fg || p.foreground, bg = p.bg || p.background;
    if (typeof fg !== 'string' || typeof bg !== 'string') continue;
    pairs.push({ fg: fg.replace(/^--/, ''), bg: bg.replace(/^--/, ''), min: Number(p.min || p.minRatio || 0) || null });
  }
  return pairs.length ? pairs : null;
}

function loadContext(target) {
  const ctx = { target, lock: null, lockPath: null, designDir: null, registry: BUILTIN_REGISTRY, registrySource: 'builtin', contrastPairs: null, themeVars: new Set(), uncovered: [] };
  for (const cand of ['design/hub-lock.json', 'hub-lock.json', 'design/ui-kit.lock.json', 'ui-kit.lock.json']) {
    const p = join(target, cand);
    if (existsSync(p)) {
      ctx.lockPath = p;
      ctx.lock = readJson(p, cand);
      ctx.designDir = dirname(p);
      break;
    }
  }
  if (!ctx.designDir) {
    for (const cand of ['design', '.']) {
      if (existsSync(join(target, cand, 'tokens.css'))) { ctx.designDir = join(target, cand); break; }
    }
  }
  const regCands = ctx.designDir ? [join(ctx.designDir, 'registry.snapshot.json'), join(ctx.designDir, 'token-registry.json')] : [];
  regCands.push(join(target, 'registry/token-registry.json'));
  for (const p of regCands) {
    if (existsSync(p)) {
      const reg = readJson(p, 'registry');
      const names = collectVarNames(reg, new Set());
      if (names.size) { ctx.registry = names; ctx.registrySource = toPosix(relative(target, p)); }
      ctx.contrastPairs = collectContrastPairs(reg);
      break;
    }
  }
  if (ctx.designDir && existsSync(join(ctx.designDir, 'theme.css'))) {
    const theme = stripCssComments(readFileSync(join(ctx.designDir, 'theme.css'), 'utf8'));
    for (const d of cssDeclarations(theme)) if (d.prop.startsWith('--')) ctx.themeVars.add(d.prop);
  }
  const dims = ctx.lock?.dims || ctx.lock?.dimensions || {};
  ctx.surface = typeof (dims.surface ?? ctx.lock?.surface) === 'string' ? (dims.surface ?? ctx.lock.surface) : null;
  ctx.palette = typeof (dims.palette ?? ctx.lock?.palette) === 'string' ? (dims.palette ?? ctx.lock.palette) : null;
  ctx.approved = ctx.lock?.approved || {};
  return ctx;
}

function lockHash(lock, basename) {
  const v = lock?.sha256?.[basename] ?? lock?.files?.[basename]?.sha256 ?? lock?.files?.[basename];
  return typeof v === 'string' ? v.replace(/^sha256[-:]/, '').toLowerCase() : null;
}

// ———————————————————————————————— 项目级检查（I1 / I4-tokens / I5 / I6 / V06）————————————————————————————————

// 只从 Hub 自身加载纯数据模块，不执行 --target 工程中的代码。
// 与 Craft Lab normalizeRecipe 一致，去重并忽略未知 ID。
function checkRecipe(recipe, lockPath, report) {
  if (!Array.isArray(recipe) || !recipe.length) return;
  const dir = join(import.meta.dirname, '../showroom/src/craft/terms');
  const require = createRequire(import.meta.url);
  const stars = new Set();
  for (const file of readdirSync(dir)) {
    const match = /^cat(\d+)-[\w-]+\.ts$/.exec(file);
    if (!match) continue;
    const terms = require(join(dir, file))['TERMS_CAT' + match[1]];
    for (const term of terms) if (term.showpiece === true) stars.add(term.id);
  }
  const ids = [...new Set(recipe)].filter(id => stars.has(id));
  if (ids.length > 2) {
    report.warn('W-SHOWPIECE', lockPath, 1, 1,
      `recipe 含 ${ids.length} 个 Showpiece ★（${ids.join('、')}），超过单页上限 2 个`,
      '精简星标术语或拆分到不同页面');
  }
}

function checkProject(ctx, report) {
  const { target, designDir, lock } = ctx;
  const rel = (p) => toPosix(relative(target, p));
  const tokensPath = designDir ? join(designDir, 'tokens.css') : null;
  const hasTokens = tokensPath && existsSync(tokensPath);

  // I1 锁完整性 + V06 锁存在性
  if (!lock) {
    if (hasTokens) report.error('V06', rel(tokensPath), 1, 1, '存在 tokens.css 但缺少 hub-lock.json，无法确认设计主稿来源', '通过 hub export 重新导出并提交 hub-lock.json');
    else report.uncover('I1/V06', '未发现 hub-lock.json 与 tokens.css：锁完整性、对比度、表面一致性未覆盖');
  } else {
    const lockName = rel(ctx.lockPath);
    checkRecipe(lock.recipe, lockName, report);
    for (const f of ['tokens.css', 'theme.css']) {
      const p = join(designDir, f);
      const expected = lockHash(lock, f);
      if (!existsSync(p)) { report.error('I1', rel(p), 1, 1, `${f} 缺失（${lockName} 已锁定）`, '从 Hub 重新导出，不得手工重建'); continue; }
      if (!expected) { report.error('I1', rel(ctx.lockPath), 1, 1, `${lockName} 未记录 ${f} 的 sha256`, '重新执行 hub export 生成完整锁'); continue; }
      const actual = sha256(readFileSync(p));
      if (actual !== expected) report.error('I1', rel(p), 1, 1, `${f} sha256 与锁不一致（锁 ${expected.slice(0, 8)}，实际 ${actual.slice(0, 8)}），文件被改动`, '还原该文件；风格变更须走 Showroom 确认 → hub export → 更新 lock');
    }
    if (!lock.preset) report.error('V06', rel(ctx.lockPath), 1, 1, `${lockName} 缺少 preset 字段，无法追溯批准的主稿`, '重新导出锁文件');
    const appr = lock.approval?.sha256?.['tokens.css'] ?? lock.approval?.tokensSha256;
    if (appr && lockHash(lock, 'tokens.css') && appr !== lockHash(lock, 'tokens.css')) {
      report.error('V06', rel(ctx.lockPath), 1, 1, '批准记录中的 tokens.css 摘要与锁不符，主稿已过期', '重新在 review.html 审片并更新批准记录');
    }
  }

  // I4（tokens.css 侧）+ I6 对比度
  if (hasTokens) {
    const raw = readFileSync(tokensPath, 'utf8');
    const css = stripCssComments(raw);
    const at = lineIndex(raw);
    const allowed = new Set([...ctx.registry, ...ctx.themeVars]);
    for (const d of cssDeclarations(css)) {
      if (d.prop.startsWith('--') && !allowed.has(d.prop) && !d.prop.startsWith('--tw-')) {
        const { line, column } = at(d.start);
        report.error('I4', rel(tokensPath), line, column, `tokens.css 定义了未登记的变量 ${d.prop}`, '新增变量须先登记到 registry 并经人类批准');
      }
    }
    checkContrast(ctx, css, raw, rel(tokensPath), report);
  }

  // I5 依赖黑名单
  const pkgPath = join(target, 'package.json');
  if (existsSync(pkgPath)) {
    const pkg = readJson(pkgPath, 'package.json');
    const raw = readFileSync(pkgPath, 'utf8');
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const name of Object.keys(pkg[field] || {})) {
        if (BLACKLIST_DEPS.some((re) => re.test(name))) {
          const idx = raw.indexOf(`"${name}"`);
          const { line, column } = lineIndex(raw)(Math.max(0, idx));
          report.error('I5', 'package.json', line, column, `${field} 引入了黑名单 UI/图标库 ${name}`, '只用 components/ui/ 中的 shadcn 组件与 lucide-react 图标');
        }
      }
    }
  }
}

function checkContrast(ctx, css, raw, relPath, report) {
  const at = lineIndex(raw);
  const scopes = { light: new Map(), dark: new Map() };
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const sel = m[1].trim();
    const scope = /(^|[\s,])\.dark\b/.test(sel) || /\[data-mode=["']?dark/.test(sel) ? 'dark' : /:root|html|\[data-mode=["']?light/.test(sel) ? 'light' : null;
    if (!scope) continue;
    const bodyStart = m.index + m[0].indexOf('{') + 1;
    for (const d of cssDeclarations(m[2], bodyStart)) {
      if (d.prop.startsWith('--')) scopes[scope].set(d.prop.slice(2), { value: d.value.trim(), pos: d.start });
    }
  }
  if (!scopes.light.size && !scopes.dark.size) { report.uncover('I6', `${relPath} 中未找到 :root / .dark 变量块`); return; }
  const isSignal = ctx.palette === 'signal' || /signal|A11Y/i.test(String(ctx.lock?.preset || ''));
  const pairs = ctx.contrastPairs || DEFAULT_PAIRS.map(([fg, bg]) => ({ fg, bg, min: null }));

  const resolveVar = (scope, name, depth = 0) => {
    const own = scopes[scope].get(name) ?? (scope === 'dark' ? scopes.light.get(name) : undefined);
    if (!own || depth > 8) return null;
    const ref = own.value.match(/^var\(--([\w-]+)\)$/);
    if (ref) return resolveVar(scope, ref[1], depth + 1);
    return own;
  };

  for (const scope of ['light', 'dark']) {
    if (!scopes[scope].size) continue;
    for (const { fg, bg, min } of pairs) {
      const f = resolveVar(scope, fg), b = resolveVar(scope, bg);
      if (!f || !b) continue;
      const fc = parseColor(f.value), bc = parseColor(b.value);
      if (!fc || !bc) { report.uncover('I6', `${scope} --${fg} / --${bg} 无法静态解析（${f.value} / ${b.value}）`); continue; }
      if (fc.alpha < 1 || bc.alpha < 1) { report.uncover('I6', `${scope} --${fg} / --${bg} 含透明度，需补实际渲染证据`); continue; }
      const ratio = contrastRatio(fc, bc);
      const need = min || (isSignal ? 7 : 4.5);
      if (ratio < need) {
        const { line, column } = at(f.pos);
        report.error('I6', relPath, line, column, `[${scope}] --${fg} 对 --${bg} 对比度 ${ratio.toFixed(2)}:1 < ${need}:1（${f.value} on ${b.value}）`, '调整色板取值后经 Showroom 复测并重新导出；不得在组件中私改颜色');
      }
    }
  }
}

// ———————————————————————————————— 文件级检查（I2 I3 I4 I7 I8 V01–V03 + 警告）————————————————————————————————

export function scanSource(src, relPath, ctx, report) {
  const ext = extname(relPath).toLowerCase();
  const { code, cssRanges } = prepareSource(src, ext);
  const at = lineIndex(src);
  const err = (rule, pos, msg, sug) => { const { line, column } = at(pos); report.error(rule, relPath, line, column, msg, sug); };
  const warn = (rule, pos, msg, sug) => { const { line, column } = at(pos); report.warn(rule, relPath, line, column, msg, sug); };
  const allowedRefs = new Set([...ctx.registry, ...ctx.themeVars]);
  const surface = ctx.surface;
  const approvedGradient = (ctx.approved.gradients || []).includes(relPath);
  const approvedShadow = (ctx.approved.shadows || []).includes(relPath);
  const policy = effectPolicy(ctx, relPath);
  const selectorsAt = policy ? selectorLookup(code) : null;
  // 命中豁免则记账并返回 true；kind 对应 EFFECT_LAYERS 中的选择器清单
  const exempt = (rule, ok) => { if (ok) report.exempt(rule, relPath); return ok; };
  const exemptAt = (rule, kind, pos, prop, value) => {
    if (!policy) return false;
    const sels = selectorsAt(pos);
    return exempt(rule, sels.length > 0 && sels.every((s) => policy[kind].includes(s)) && isTokenDerived(prop, value));
  };

  // CSS 区段：只看声明值，选择器中的 #id 天然不进入判定
  const inCss = (pos) => cssRanges.some(([a, b]) => pos >= a && pos < b);
  for (const [a, b] of cssRanges) {
    const css = code.slice(a, b);
    // I8：@font-face 只能出现在 design/
    const ff = /@font-face\b/g;
    let m;
    while ((m = ff.exec(css))) err('I8', a + m.index, '业务代码中声明了 @font-face', '字体由 design/tokens.css 的 --typo-* 统一提供');
    for (const d of cssDeclarations(css, a)) checkDeclaration(d.prop, d.value, d.valueStart, d.start);
  }

  function checkDeclaration(prop, value, valueStart, propStart) {
    const v = stripUrls(value);
    // I4/V04：业务代码定义自定义属性
    if (prop.startsWith('--')) {
      if (ctx.registry.has(prop) || ctx.themeVars.has(prop)) err('V04', propStart, `业务代码重定义受管变量 ${prop}`, '受管变量只能由 design/tokens.css 提供');
      else if (!(policy && exempt('I4', policy.defines.includes(code.slice(propStart, propStart + prop.length)) && isTokenDerived(prop, value)))) err('I4', propStart, `业务代码定义了未登记的 CSS 变量 ${prop}`, '缺少语义键时提议增补 registry，不要私造局部变量');
    }
    // V01：色值字面量
    let m;
    RE_HEX.lastIndex = 0;
    while ((m = RE_HEX.exec(v))) err('V01', valueStart + m.index, `CSS 声明 ${prop} 中出现十六进制色值 ${m[0]}`, '改用 var(--语义变量)');
    RE_COLOR_FN.lastIndex = 0;
    while ((m = RE_COLOR_FN.exec(v))) err('V01', valueStart + m.index, `CSS 声明 ${prop} 中直接使用 ${m[1]}() 色值`, '改用 var(--语义变量)');
    // V02：字阶字面量
    if ((prop === 'font-size' || prop === 'font') && /\d(?:px|rem|em|pt|%|vw|vh|ch)\b/i.test(v) && !isVarOnly(v)
      && !(/^\s*clamp\([^()]*\)\s*$/.test(v) && exemptAt('V02', 'displayType', propStart, prop, value))) {
      err('V02', valueStart, `${prop} 使用字面量字号 ${value.trim()}`, '使用 text-* 语义字阶或 var(--density-text-base) 派生值');
    }
    if (prop === 'font-family' && !isVarOnly(v) && !/^\s*(inherit|initial|unset)\s*$/i.test(v)) {
      err('I8', valueStart, `font-family 写死字体 ${value.trim()}`, '使用 font-sans / font-heading / var(--typo-*)');
    }
    // V03：未批准的渐变 / 阴影
    if (RE_CSS_GRADIENT.test(v) && !approvedGradient && !exemptAt('V03', 'gradients', propStart, prop, value)) err('V03', valueStart, `未批准的渐变 ${prop}`, '渐变须在锁文件 approved.gradients 中登记该文件');
    if ((prop === 'box-shadow' || prop === 'text-shadow') && !SAFE_KEYWORDS.test(v) && !isVarOnly(v) && !approvedShadow
      && !exemptAt('V03', 'shadows', propStart, prop, value)) {
      err('V03', valueStart, `未批准的 ${prop} 字面量`, '使用 shadow-sm/md/lg（映射 --surface-shadow-*）或 none');
    }
    if (prop === 'filter' && /drop-shadow\(/i.test(v) && !approvedShadow && !exemptAt('V03', 'shadows', propStart, prop, value)) err('V03', valueStart, '未批准的 drop-shadow() 滤镜', '使用表面阴影 Token');
    // I7：表面一致性
    if (surface && surface !== 'glass' && /backdrop-filter/.test(prop) && /blur\(/i.test(v)) err('I7', valueStart, `当前表面 ${surface} 不允许 backdrop-filter: blur`, '仅 glass 表面可使用毛玻璃');
    if (surface === 'flat' && prop === 'box-shadow' && !SAFE_KEYWORDS.test(v)) err('I7', valueStart, 'flat 表面不允许阴影', '只靠描边与留白分层');
    // 警告：循环动画
    if ((prop === 'animation' || prop === 'animation-iteration-count') && /\binfinite\b/i.test(v)) warn('W-ANIMATE', valueStart, '无限循环动画', '确认业务用途并响应 prefers-reduced-motion');
  }

  // 非 CSS 区段（JS/TS/模板）：字符串与类名
  let m;
  RE_HEX.lastIndex = 0;
  while ((m = RE_HEX.exec(code))) {
    if (inCss(m.index)) continue;
    const before = code.slice(Math.max(0, m.index - 12), m.index);
    if (/url\(\s*['"]?$/i.test(before) || /(?:href|to|id|for)\s*=\s*\{?\s*['"`]$/i.test(before)) continue; // url(#id)、锚点
    if (/-\[$/.test(before)) continue; // bg-[#fff] 由任意值规则统一报出，避免重复
    // 文本常量豁免：仅当色值紧跟引号/括号/冒号/等号/逗号等“值位置”时才判定（"Issue #123" 不报）
    if (!/['"`[(,=:]$/.test(before) && !/[:,(]\s+$/.test(before)) continue;
    err('I2', m.index, `出现十六进制色值 ${m[0]}`, '改用语义工具类（bg-primary）或 var(--语义变量)');
  }
  RE_COLOR_FN.lastIndex = 0;
  while ((m = RE_COLOR_FN.exec(code))) {
    if (inCss(m.index)) continue;
    err('I2', m.index, `出现 ${m[1]}() 色值字面量`, '改用语义工具类或 var(--语义变量)');
  }
  RE_PALETTE_CLASS.lastIndex = 0;
  while ((m = RE_PALETTE_CLASS.exec(code))) {
    if (inCss(m.index)) continue;
    err('I2', m.index, `Tailwind 原生调色板类 ${m[0]}`, '改用语义类：bg-background / text-muted-foreground / bg-success 等');
  }
  RE_ARBITRARY.lastIndex = 0;
  while ((m = RE_ARBITRARY.exec(code))) {
    if (inCss(m.index)) continue;
    const util = m[1].replace(/^-/, '');
    const val = m[2];
    if (/^(?:[a-z-]+:)?var\(--[\w-]+\)$/.test(val)) continue; // bg-[var(--brand)] 交给 I4 校验引用
    const colorish = /#|rgb|hsl|oklch|oklab|lab\(|lch\(/i.test(val);
    if (util === 'font' || ARB_ALWAYS.test(util) || colorish) {
      const rule = util === 'font' ? 'I8' : 'I2';
      err(rule, m.index, `Tailwind 任意值 ${m[0]}`, util === 'font' ? '使用 font-sans / font-heading / font-mono' : '使用 Token 刻度（text-sm、p-4、rounded-lg、h-control-md 等）');
    }
  }
  RE_DARK_COLOR.lastIndex = 0;
  while ((m = RE_DARK_COLOR.exec(code))) err('I3', m.index, `组件中用 dark: 改颜色 ${m[0]}`, '深浅色只由 tokens.css 的 .dark 切换');

  // I3：内联 style 视觉硬编码
  if (ext !== '.css') {
    const reHtmlStyle = /\sstyle\s*=\s*(["'])([\s\S]*?)\1/g;
    while ((m = reHtmlStyle.exec(code))) {
      const valStart = m.index + m[0].indexOf(m[1]) + 1;
      for (const d of cssDeclarations(m[2], valStart)) {
        if (VISUAL_STYLE_PROPS.test(d.prop) && !isVarOnly(d.value) && !SAFE_KEYWORDS.test(d.value)) err('I3', d.start, `内联 style 硬编码视觉属性 ${d.prop}: ${d.value.trim()}`, '改用语义工具类');
      }
    }
    const reJsxStyle = /\bstyle\s*=\s*\{\{([\s\S]*?)\}\}/g;
    while ((m = reJsxStyle.exec(code))) {
      const bodyStart = m.index + m[0].indexOf('{{') + 2;
      const reProp = /([A-Za-z]+)\s*:\s*(['"`])([^'"`]*)\2|([A-Za-z]+)\s*:\s*(\d+(?:\.\d+)?)/g;
      let p;
      while ((p = reProp.exec(m[1]))) {
        const key = (p[1] || p[4]).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
        const value = p[3] ?? p[5];
        if (VISUAL_STYLE_PROPS.test(key) && !isVarOnly(value) && !SAFE_KEYWORDS.test(value)) err('I3', bodyStart + p.index, `内联 style 硬编码视觉属性 ${key}: ${value}`, '改用语义工具类');
      }
    }
  }

  // I4/V04：引用未登记变量（仅 var(--x) 引用；--tw-* 为 Tailwind 内部变量）
  const reVar = /(?:var\(\s*|(?<=[\w]-)\()(--[\w-]+)/g; // var(--x) 与 Tailwind v4 的 bg-(--x)
  while ((m = reVar.exec(code))) {
    const name = m[1];
    if (allowedRefs.has(name) || name.startsWith('--tw-')) continue;
    if (inCss(m.index) && definedLocally(code, name)) continue; // 本地定义已在 I4 报出，避免重复
    if (policy && exempt('V04', policy.refs.includes(name))) continue;
    err('V04', m.index, `引用了未登记的 CSS 变量 ${name}`, '只引用 registry 中的语义变量');
  }

  // I7：表面类条件检查
  if (surface) {
    const reBlur = /(?<![\w-])(?:[\w-]+:)*backdrop-blur(?:-[\w]+)?(?![\w-])/g;
    if (surface !== 'glass') while ((m = reBlur.exec(code))) if (!inCss(m.index)) err('I7', m.index, `当前表面 ${surface} 不允许 ${m[0]}`, '仅 glass 表面可使用毛玻璃');
    if (surface === 'flat') {
      const reShadow = /(?<![\w-])(?:[\w-]+:)*(?:drop-)?shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl|inner))?(?![\w-])/g;
      while ((m = reShadow.exec(code))) if (!inCss(m.index)) err('I7', m.index, `flat 表面不允许阴影类 ${m[0]}`, '只靠描边与留白分层');
    }
  } else if (/backdrop-blur|shadow-/.test(code)) {
    report.uncover('I7', `${relPath}：未读取到锁文件的 surface，表面条件检查未覆盖`);
  }

  // —— 警告级 ——
  const reAccent = /(?<![\w-])((?:[\w\-\[\]=&"'.]+:)*)bg-accent(?![\w-])/g;
  while ((m = reAccent.exec(code))) {
    if (!/(hover|focus|active|data-|aria-|selected|open|checked)/.test(m[1])) warn('W-ACCENT', m.index, `${m[0]} 用在非悬停/选中场景`, '品牌强调用 bg-brand；accent 仅用于 hover / 选中底色');
  }
  const reGrad = /(?<![\w-])(?:[\w-]+:)*(?:bg-gradient-to-[a-z]+|bg-linear-[\w-]+|bg-radial(?:-[\w-]+)?|bg-conic(?:-[\w-]+)?|bg-clip-text)(?![\w-])/g;
  while ((m = reGrad.exec(code))) warn('W-GRADIENT', m.index, `渐变/渐变文字类 ${m[0]}`, '无业务理由的渐变属 Anti-slop V1');
  const reAnim = /(?<![\w-])(?:[\w-]+:)*animate-(?!none\b)[\w-]+(?![\w-])/g;
  while ((m = reAnim.exec(code))) if (!inCss(m.index)) warn('W-ANIMATE', m.index, `循环动画类 ${m[0]}`, '确认业务用途并配合 motion-safe: / prefers-reduced-motion');
  if (ext !== '.css' && ext !== '.mjs' && ext !== '.cjs') {
    const reEmoji = /\p{Extended_Pictographic}/gu;
    while ((m = reEmoji.exec(code))) if (!inCss(m.index) && !/[\u00a9\u00ae\u2122]/.test(m[0])) warn('W-EMOJI', m.index, `出现 Emoji ${m[0]}，疑似充当图标`, '图标只用 lucide-react');
  }
  const reLorem = /lorem ipsum|示例文本/gi;
  while ((m = reLorem.exec(code))) warn('W-LOREM', m.index, `占位文案 "${m[0]}"`, '使用真实业务文案');
}

function definedLocally(code, name) {
  return new RegExp(`(^|[{;\\s])${name.replace(/[-]/g, '\\-')}\\s*:`).test(code);
}

// ———————————————————————————————— 文件收集 ————————————————————————————————

function isExcluded(relPosix) {
  const parts = relPosix.split('/');
  if (parts.some((p) => EXCLUDED_DIRS.includes(p))) return true;
  if (relPosix.startsWith('design/') || relPosix.includes('/components/ui/') || relPosix.startsWith('components/ui/')) return true;
  if (/\.(test|spec)\.[jt]sx?$/.test(relPosix) || relPosix.endsWith('.snap')) return true;
  return false;
}

function walk(dir, acc) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.') || EXCLUDED_DIRS.includes(ent.name)) continue;
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else if (CODE_EXTS.has(extname(ent.name).toLowerCase())) acc.push(p);
  }
  return acc;
}

/** 从 stdin JSON 中收集路径：数组 / {files} / {changed_files, adjacent_files} / 按任务 ID 分组 */
export function collectPathsFromJson(node, acc = []) {
  if (typeof node === 'string') acc.push(node);
  else if (Array.isArray(node)) node.forEach((x) => collectPathsFromJson(x, acc));
  else if (node && typeof node === 'object') {
    const keys = ['files', 'changed_files', 'changedFiles', 'adjacent_files', 'adjacentFiles'];
    const hit = keys.filter((k) => k in node);
    if (hit.length) hit.forEach((k) => collectPathsFromJson(node[k], acc));
    else Object.values(node).forEach((v) => { if (v && typeof v === 'object') collectPathsFromJson(v, acc); });
  }
  return acc;
}

const cleanPath = (p) => p.replace(/\[ADJACENT_PATCH\]/g, '').trim().replace(/^\.\//, '');

// ———————————————————————————————— 报告 ————————————————————————————————

function createReport() {
  const errors = [], warnings = [], uncovered = [], notes = [], exemptions = [];
  const mk = (severity, rule, path, line, column, message, suggestion) => ({ rule, severity, path, line, column, message, suggestion });
  return {
    errors, warnings, uncovered, notes, exemptions,
    error: (...a) => errors.push(mk('error', ...a)),
    warn: (...a) => warnings.push(mk('warning', ...a)),
    uncover: (rule, reason) => { if (!uncovered.some((u) => u.rule === rule && u.reason === reason)) uncovered.push({ rule, reason }); },
    note: (n) => notes.push(n),
    exempt: (rule, path) => {
      const hit = exemptions.find((e) => e.rule === rule && e.path === path);
      if (hit) hit.count++; else exemptions.push({ rule, path, count: 1 });
    },
  };
}

const sortItems = (arr) => arr.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line || a.column - b.column || a.rule.localeCompare(b.rule));

// ———————————————————————————————— 主流程 ————————————————————————————————

export function parseArgs(argv) {
  const opts = { target: process.cwd(), files: null, filesFrom: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => { if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new EnvError(`参数 ${a} 缺少取值`); return argv[++i]; };
    if (a === '--target') opts.target = next();
    else if (a === '--files') opts.files = next().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--files-from') { opts.filesFrom = next(); if (opts.filesFrom !== '-') throw new EnvError('--files-from 目前只支持 "-"（从 stdin 读取 JSON）'); }
    else if (a === '--json') opts.json = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else throw new EnvError(`未知参数：${a}`);
  }
  return opts;
}

export function verify({ target, files = null }) {
  const abs = resolve(target);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) throw new EnvError(`--target 不是目录：${target}`);
  const ctx = loadContext(abs);
  const report = createReport();
  checkProject(ctx, report);

  let list;
  if (files) {
    list = [];
    for (const f of [...new Set(files.map(cleanPath))].filter(Boolean)) {
      const p = resolve(abs, f);
      const rp = toPosix(relative(abs, p));
      if (!existsSync(p)) { report.note(`跳过不存在（可能已删除）的文件：${rp}`); continue; }
      if (statSync(p).isDirectory()) { walk(p, []).forEach((x) => list.push(x)); continue; }
      if (!CODE_EXTS.has(extname(p).toLowerCase())) continue;
      list.push(p);
    }
  } else {
    const src = join(abs, 'src');
    list = existsSync(src) ? walk(src, []) : walk(abs, []);
  }
  let scanned = 0;
  for (const p of [...new Set(list)]) {
    const rp = toPosix(relative(abs, p));
    if (isExcluded(rp)) continue;
    scanned++;
    scanSource(readFileSync(p, 'utf8'), rp, ctx, report);
  }
  sortItems(report.errors);
  sortItems(report.warnings);
  return {
    ok: report.errors.length === 0,
    exitCode: report.errors.length ? 1 : 0,
    target: abs,
    context: { lock: ctx.lockPath ? toPosix(relative(abs, ctx.lockPath)) : null, preset: ctx.lock?.preset ?? null, surface: ctx.surface, palette: ctx.palette, registry: ctx.registrySource },
    summary: { errors: report.errors.length, warnings: report.warnings.length, filesScanned: scanned, uncovered: report.uncovered.length },
    violations: report.errors,
    warnings: report.warnings,
    uncovered: report.uncovered,
    notes: report.notes,
    exemptions: report.exemptions,
  };
}

function truncate(result) {
  return {
    ...result,
    violations: result.violations.slice(0, MAX_ITEMS),
    warnings: result.warnings.slice(0, MAX_ITEMS),
    uncovered: result.uncovered.slice(0, MAX_ITEMS),
    truncated: { violations: Math.max(0, result.violations.length - MAX_ITEMS), warnings: Math.max(0, result.warnings.length - MAX_ITEMS) },
  };
}

function formatText(r) {
  const lines = [];
  const fmt = (x) => `${x.severity === 'error' ? 'ERROR' : 'WARN '} ${x.rule.padEnd(10)} ${x.path}:${x.line}:${x.column}  ${x.message}${x.suggestion ? `  → ${x.suggestion}` : ''}`;
  lines.push(`verify-invariants · preset=${r.context.preset ?? '-'} surface=${r.context.surface ?? '-'} registry=${r.context.registry}`);
  for (const v of r.violations) lines.push(fmt(v));
  if (r.truncated.violations) lines.push(`…… 另有 ${r.truncated.violations} 条违规未显示（截断前 ${MAX_ITEMS} 条）`);
  for (const w of r.warnings) lines.push(fmt(w));
  if (r.truncated.warnings) lines.push(`…… 另有 ${r.truncated.warnings} 条警告未显示`);
  for (const u of r.uncovered) lines.push(`UNCOVERED ${u.rule}  ${u.reason}`);
  for (const e of r.exemptions) lines.push(`EXEMPT ${e.rule}  ${e.path} ×${e.count}  特效展示层登记豁免（EFFECT_LAYERS）`);
  for (const n of r.notes) lines.push(`NOTE  ${n}`);
  lines.push(`${r.ok ? 'PASS' : 'FAIL'} · errors=${r.summary.errors} warnings=${r.summary.warnings} files=${r.summary.filesScanned} uncovered=${r.summary.uncovered} · exit ${r.exitCode}`);
  return lines.join('\n');
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
    if (opts.help) {
      console.log('用法：node scripts/verify-invariants.mjs [--target <dir>] [--files a,b] [--files-from -] [--json]\n退出码：0 通过 / 1 违规 / 2 参数或环境错误');
      return 0;
    }
    let files = opts.files;
    if (opts.filesFrom) {
      const raw = await readStdin();
      let data;
      try { data = JSON.parse(raw); } catch (e) { throw new EnvError(`--files-from - 的 stdin 不是合法 JSON：${e.message}`); }
      files = [...(files || []), ...collectPathsFromJson(data)];
    }
    const result = truncate(verify({ target: opts.target, files }));
    console.log(opts.json ? JSON.stringify(result, null, 2) : formatText(result));
    return result.exitCode;
  } catch (e) {
    const msg = e instanceof EnvError ? e.message : `内部错误：${e.stack?.split('\n').slice(0, 3).join(' | ')}`;
    if (opts?.json) console.log(JSON.stringify({ ok: false, exitCode: 2, error: msg }));
    else console.error(`verify-invariants: ${msg}`);
    return 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().then((code) => { process.exitCode = code; });
}
