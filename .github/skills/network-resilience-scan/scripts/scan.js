#!/usr/bin/env node
'use strict';

/**
 * scan.js — Code assessment scanner (bundled copy — part of the
 * "network-resilience-scan" skill, see ../SKILL.md)
 *
 * STANDALONE MODE: install this skill inside the repo you want to assess
 * (typically at `.github/skills/network-resilience-scan/`) and run it from
 * THAT repo's root. It scans the current repo itself — not an
 * `app/<app>/<repo>/` tree — against the bundled checklist and writes one
 * scan-result JSON for it. Copy that JSON into an aggregator project's
 * `report/` folder (e.g. this skill's origin repo, AssessmentReport) to
 * combine many repos into one big-picture HTML report: repos that share
 * the same --app label are MERGED together there, never overwritten (see
 * the aggregator's report.js findScanResultFiles/buildCombinedData).
 *
 * Usage:
 *   node .github/skills/network-resilience-scan/scripts/scan.js
 *   node .github/skills/network-resilience-scan/scripts/scan.js --repo my-service
 *   node .github/skills/network-resilience-scan/scripts/scan.js --repo my-service --app myids
 *   node .github/skills/network-resilience-scan/scripts/scan.js --checklist path/to/other-spec.json
 *
 * --repo defaults to the current folder name; --app defaults to --repo (so
 * a lone repo is its own "app" unless you explicitly group it with others).
 *
 * Output: report/scan-result-<app>[__<repo>]-<timestamp>.json
 * (the "__<repo>" suffix only appears when --app differs from --repo, so
 * multiple repos sharing one --app label never collide/overwrite).
 *
 * Status values:
 *   fully_comply    – code evidence ratio >= 30 %
 *   partial_comply  – some evidence found (or scannable = "partial")
 *   not_comply      – no evidence found for a scannable item
 *   not_applicable  – scannable = "doc", or no patterns could be extracted
 */

const fs   = require('node:fs');
const path = require('node:path');

// ── Defaults ─────────────────────────────────────────────────────────────────
// checklist defaults to THIS skill's bundled spec (+ colocated ranking.json
// in the same folder, auto-loaded by loadRanking()) so the scan works with
// zero flags out of the box. Pass --checklist to use a different spec.
const DEFAULTS = {
  checklist    : path.join(__dirname, '..', 'assets', 'network-resilience-scan-spec.json'),
  reportDir    : 'report',
  backupDir    : 'backup',
  maxFileBytes : 1_048_576, // 1 MB — skip larger files
};

// Directories to skip entirely during file walk
const EXCLUDE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'coverage', 'vendor',
  '.nyc_output', 'cert', '.cache', 'target', '__pycache__',
  '.gradle', '.idea', '.vscode', 'out', '.next', '.nuxt', 'tmp', 'temp',
  // This tool's own output folders — in standalone mode they sit right at
  // the scanned repo root, so without this they'd be walked as if they
  // were application source (stale scan-result JSON / report HTML /
  // feedback JSON polluting evidence with self-matches).
  'report', 'backup', 'feedback',
]);

// Binary / non-text file extensions to skip
const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp', '.bmp',
  '.pdf', '.zip', '.tar', '.gz', '.bz2', '.7z', '.rar',
  '.jar', '.class', '.war', '.ear',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.mp4', '.avi', '.mov',
  '.exe', '.dll', '.so', '.dylib', '.bin',
  '.db', '.sqlite',
  '.lock',
  '.map',
  '.log',
]);

// Auto-generated dependency lock/checksum-manifest files (one per ecosystem).
// These are 100% machine-generated version pins and hashes with zero
// human-authored implementation intent — yet their long unbroken base64/hex
// blobs are a magnet for coincidental substring "hits" (e.g. a short pattern
// like "DLQ" or "B3" matching purely by chance inside a hash). Skip them by
// exact basename so they never masquerade as code evidence.
const EXCLUDE_FILES = new Set([
  'go.sum', 'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock',
  'pnpm-lock.yaml', 'composer.lock', 'Gemfile.lock', 'Cargo.lock',
  'poetry.lock', 'Pipfile.lock', 'mix.lock', 'flake.lock',
]);

// Language colour map (GitHub palette) — maps file extension → display name + colour
const LANG_COLORS = new Map([
  ['.js',    { name: 'JavaScript', color: '#f1e05a' }],
  ['.ts',    { name: 'TypeScript', color: '#3178c6' }],
  ['.jsx',   { name: 'JavaScript', color: '#f1e05a' }],
  ['.tsx',   { name: 'TypeScript', color: '#3178c6' }],
  ['.py',    { name: 'Python',     color: '#3572A5' }],
  ['.go',    { name: 'Go',         color: '#00ADD8' }],
  ['.java',  { name: 'Java',       color: '#b07219' }],
  ['.kt',    { name: 'Kotlin',     color: '#A97BFF' }],
  ['.rb',    { name: 'Ruby',       color: '#701516' }],
  ['.php',   { name: 'PHP',        color: '#4F5D95' }],
  ['.cs',    { name: 'C#',         color: '#239120' }],
  ['.cpp',   { name: 'C++',        color: '#f34b7d' }],
  ['.cc',    { name: 'C++',        color: '#f34b7d' }],
  ['.c',     { name: 'C',          color: '#555555' }],
  ['.h',     { name: 'C',          color: '#555555' }],
  ['.hpp',   { name: 'C++',        color: '#f34b7d' }],
  ['.rs',    { name: 'Rust',       color: '#dea584' }],
  ['.sh',    { name: 'Shell',      color: '#89e051' }],
  ['.yaml',  { name: 'YAML',       color: '#cb171e' }],
  ['.yml',   { name: 'YAML',       color: '#cb171e' }],
  ['.sql',   { name: 'SQL',        color: '#e38c00' }],
  ['.html',  { name: 'HTML',       color: '#e34c26' }],
  ['.tf',    { name: 'HCL',        color: '#844FBA' }],
  ['.proto', { name: 'Protobuf',   color: '#8b20fb' }],
]);

// ── Pattern Extraction ────────────────────────────────────────────────────────
/**
 * Extract searchable code patterns from a scan_hint string.
 * Returns an array of unique search terms derived from the hint text.
 *
 * Extraction rules (in priority order):
 *   1. Single-quoted strings  : 'connectTimeout', 'X-Request-ID'
 *   2. X-HTTP headers         : X-Request-ID, X-Correlation-ID
 *   3. Dotted config keys     : delivery.timeout.ms, session.timeout.ms
 *   4. camelCase identifiers  : connectTimeout, readTimeout
 *   5. @Annotations           : @CircuitBreaker
 *   6. Multi-word PascalCase  : CircuitBreaker, HystrixCommand
 *   7. Parenthetical lists    : (axios, requests, HttpClient, fetch)
 *   8. SCREAMING_SNAKE_CASE   : HALF_OPEN, MAX_RETRIES
 */

/** Add a candidate to the found set if it meets length constraints.
 *  A "regex:"-tagged value is an explicit, author-provided regex source
 *  (from an embedded "(regex: ...)" scan_hint), not an auto-extracted
 *  keyword — it's exempt from the length cap below, which exists only to
 *  filter noisy over-long prose fragments picked up by the keyword rules. */
function addPattern(found, v) {
  const s = (v || '').trim();
  if (s.startsWith(REGEX_PATTERN_PREFIX)) { found.add(s); return; }
  if (s.length >= 2 && s.length <= 60) found.add(s);
}

/** Run a capturing regex on hint; return group-1 values filtered by minimum length. */
function collectFiltered(hint, regex, minLen) {
  return [...hint.matchAll(regex)].map(([, t]) => t).filter((t) => t.length >= minLen);
}

// Generic filler/common-English words that occasionally get swept up when
// splitting a comma-separated parenthetical list (e.g. "(or equivalent)",
// "(same session)"), or when a word is written in ALL-CAPS purely for prose
// emphasis (e.g. "connectTimeout AND readTimeout") rather than as a real
// technical acronym. These carry no search value on their own, so drop them
// — reused by both extractKeywordList (rule 7) and the standalone ALL-CAPS
// acronym rule (rule 11).
const PAREN_STOPWORDS = new Set([
  'or', 'and', 'same', 'only', 'the', 'a', 'an', 'with', 'without',
  'never', 'always', 'if', 'is', 'are', 'not', 'no', 'any', 'all', 'when', 'then',
]);

/** Strip surrounding straight-quote characters (' or ") from a token. */
function stripQuotes(str) {
  let clean = str;
  while (clean.startsWith("'") || clean.startsWith('"')) clean = clean.slice(1);
  while (clean.endsWith("'") || clean.endsWith('"')) clean = clean.slice(0, -1);
  return clean;
}

/** Split a comma-separated parenthetical (e.g. "axios, requests, fetch") into
 *  cleaned keyword candidates. Multi-word segments (e.g. "OAuth token endpoint"
 *  inside "(AD, LDAP, OAuth token endpoint)") are handled specially: only the
 *  individual words that look like their own meaningful technical identifier
 *  are kept (camelCase/PascalCase/ALL-CAPS/has digits) — a lone generic
 *  dictionary word like "token" or "endpoint", left over once split apart from
 *  the phrase describing it, is almost always noise once searched on its own. */
function extractKeywordList(inner) {
  const found = [];
  for (const segment of inner.split(',')) {
    const words = segment.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    for (const raw of words) {
      const clean = stripQuotes(raw);
      if (clean.length < 2 || !/^[A-Za-z@]/.test(clean)) continue;
      if (PAREN_STOPWORDS.has(clean.toLowerCase())) continue;
      if (words.length > 1 && !looksTechnical(clean)) continue;
      found.push(clean);
    }
  }
  return found;
}

/** True when a standalone word looks like its own meaningful technical
 *  identifier (camelCase/PascalCase, ALL-CAPS, or contains digits/underscore/
 *  hyphen) rather than a plain English dictionary word. */
function looksTechnical(word) {
  if (/[A-Z]/.test(word.slice(1))) return true; // camelCase/PascalCase (uppercase after 1st char)
  if (/^[A-Z]{2,}$/.test(word)) return true;    // ALL-CAPS acronym-like
  return /[0-9_-]/.test(word);                  // has digits/underscore/hyphen
}

/**
 * From `hint[openIdx]` (expected to be an opening "("), scan forward tracking
 * paren depth and return the text between the matching outer parens
 * (exclusive), or null if unbalanced (no matching close found). Needed for
 * "(regex: ...)" blocks whose embedded pattern may itself contain parens
 * (e.g. a lookaround assertion like "(?<!\d\.)") — a naive "up to the first
 * )" scan would truncate those instead of matching the true closing paren.
 */
function extractBalancedParenBlock(hint, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < hint.length; i++) {
    if (hint[i] === '(') depth++;
    else if (hint[i] === ')') {
      depth--;
      if (depth === 0) return hint.slice(openIdx + 1, i);
    }
  }
  return null;
}

/** Extract items from parenthetical lists like (axios, requests, HttpClient, fetch),
 *  and "(regex: ...)" embedded regex sources. */
function extractParentheticalItems(hint) {
  const results = [];

  // "(regex: <pattern>)" embeds a literal regex to search with directly,
  // rather than a list of plain keywords — handled first, paren-balance
  // aware, and kept as the raw source (tagged with REGEX_PATTERN_PREFIX)
  // instead of splitting it apart.
  const regexTagRe = /\(regex:/gi;
  let m;
  while ((m = regexTagRe.exec(hint))) {
    const inner = extractBalancedParenBlock(hint, m.index);
    if (inner === null) continue; // unbalanced — skip rather than mis-parse
    results.push(REGEX_PATTERN_PREFIX + inner.slice(inner.indexOf(':') + 1).trim());
  }

  for (const [, inner] of hint.matchAll(/\(([^)]{2,120})\)/g)) {
    // Already handled (paren-balance aware) above — even when this naive,
    // non-nesting scan truncates the block early, the "regex:" prefix
    // survives intact, so this skip check still reliably recognizes it.
    if (/^regex:/i.test(inner)) continue;
    // Only treat the parenthetical as a keyword list when it actually looks like
    // one (comma-separated). A single prose aside like "(or equivalent)" is not
    // a list of search terms and would otherwise inject noise like "or"/"timeout".
    if (!inner.includes(',')) continue;
    results.push(...extractKeywordList(inner));
  }
  return results;
}

// Marks a pattern extracted from an embedded "(regex: ...)" hint as a raw regex
// source to be compiled directly, instead of escaped for literal-substring search.
const REGEX_PATTERN_PREFIX = 'regex:';
// Well-known HTTP status codes recognized as literal search terms (rule 14) —
// a bare 3-digit number in a hint is only meaningful as a "pattern" when it's
// actually a status code, not some unrelated number (a duration, a count, etc).
const HTTP_STATUS_CODES = new Set([
  '100', '101', '200', '201', '202', '204', '206',
  '301', '302', '304', '307', '308',
  '400', '401', '402', '403', '404', '405', '408', '409', '410', '422', '425', '429',
  '500', '501', '502', '503', '504',
]);
// Evidence snippets show a small code block (not just the bare matched line):
// this many lines of surrounding context are included before/after the hit.
const EVIDENCE_CONTEXT_BEFORE = 2;
const EVIDENCE_CONTEXT_AFTER  = 2;
const EVIDENCE_MAX_LINE_CHARS = 200;
const EVIDENCE_MAX_BLOCK_CHARS = 600;

// Each rule extracts one category of searchable token from a scan_hint string.
// Kept as a data-driven table (rather than one long function) so extractPatterns
// stays simple to read/extend — see the module docstring above for the list.
// The parenthetical-list rule is named (not inline) so CODE_SNIPPET_RULES below
// can exclude it by reference.
const parentheticalListRule = (hint) => extractParentheticalItems(hint);

const PATTERN_RULES = [
  // 1. Single-quoted strings
  (hint) => collectFiltered(hint, /'([^'\n]{1,59})'/g, 2),
  // 2. X- HTTP headers
  (hint) => collectFiltered(hint, /\b(X-[A-Za-z][A-Za-z0-9-]+)/g, 2),
  // 3. Dotted config keys
  (hint) => collectFiltered(hint, /\b([a-z][a-z0-9]*(?:\.[a-z][a-z0-9]+)+)\b/g, 5),
  // 4. camelCase identifiers
  (hint) => collectFiltered(hint, /\b([a-z][a-z0-9]*[A-Z][a-zA-Z0-9]*)\b/g, 4),
  // 5. @Annotations
  (hint) => collectFiltered(hint, /@([A-Z][a-zA-Z]+)/g, 1).map((t) => '@' + t),
  // 6. Multi-word PascalCase
  (hint) => collectFiltered(hint, /\b([A-Z][a-z]+(?:[A-Z][a-z]+)+)\b/g, 6),
  // 7. Parenthetical lists: (axios, requests, HttpClient, fetch)
  parentheticalListRule,
  // 8. SCREAMING_SNAKE_CASE
  (hint) => collectFiltered(hint, /\b([A-Z][A-Z0-9]+_[A-Z0-9_]+)\b/g, 5),
  // 9. lower snake_case identifiers, e.g. idempotency_key, target_session_attrs
  (hint) => collectFiltered(hint, /\b([a-z][a-z0-9]*_[a-z0-9]+(?:_[a-z0-9]+)*)\b/g, 6),
  // 10. Multi-word ALL-CAPS phrases, e.g. ON CONFLICT DO UPDATE, READ UNCOMMITTED
  (hint) => collectFiltered(hint, /\b([A-Z]{2,}(?:\s[A-Z]{2,}){1,4})\b/g, 5),
  // 11. Standalone ALL-CAPS technical acronyms, e.g. DBCP, JDBC, TTL
  (hint) => collectFiltered(hint, /\b([A-Z]{3,})\b/g, 3).filter((t) => !PAREN_STOPWORDS.has(t.toLowerCase())),
  // 12. Hyphenated Header-Case tokens, e.g. Idempotency-Key
  (hint) => collectFiltered(hint, /\b([A-Z][a-z]+(?:-[A-Z][a-z]+)+)\b/g, 6),
  // 13. URL/path literals, e.g. /health, /actuator/health, /ready
  (hint) => collectFiltered(hint, /(\/[a-zA-Z][a-zA-Z0-9/_-]{1,40})/g, 2),
  // 14. Known HTTP status codes (only well-known codes, to avoid matching arbitrary numbers)
  (hint) => collectFiltered(hint, /\b([1-5]\d{2})\b/g, 3).filter((t) => HTTP_STATUS_CODES.has(t)),
];

// Rules safe to run against a code SNIPPET (rather than scan_hint prose) — every
// rule except the parenthetical-list one, which assumes a flat comma-separated
// prose list like "(axios, requests, fetch)" and mis-parses real code's nested
// parens (e.g. `outer(inner(), 'x')`) into garbled tokens (stray "key:"/"fn("
// fragments). Used by extractItemPatterns() as a fallback source.
const CODE_SNIPPET_RULES = PATTERN_RULES.filter((rule) => rule !== parentheticalListRule);

function extractPatterns(hint, rules = PATTERN_RULES) {
  const found = new Set();
  for (const rule of rules) {
    for (const t of rule(hint)) addPattern(found, t);
  }
  return [...found];
}

/**
 * Extract searchable patterns for one checklist item.
 *
 * Primarily mines `scan_hint`. Some hints are pure prose describing a code
 * *behaviour* to look for (e.g. "Search for any code path that skips or
 * bypasses authentication checks...") with no quoted strings, camelCase
 * identifiers, or other tokens any rule can grab — extractPatterns then
 * returns [], which forces the item to `not_applicable` regardless of it
 * being marked `scannable: "code"`. When that happens, fall back to mining
 * the item's `example` field instead: per the checklist spec it's "a short
 * illustrative code/config snippet", i.e. actual code, so it usually has the
 * concrete identifiers the hint's prose lacks (e.g. CALLER-014's hint has no
 * extractable token, but its example `auditLog.warn('AUTH_BYPASSED', ...)`
 * yields `auditLog`/`AUTH_BYPASSED`).
 */
function extractItemPatterns(item) {
  const hintPatterns = extractPatterns(item.scan_hint);
  if (hintPatterns.length > 0) return { patterns: hintPatterns, patternsSource: 'hint' };

  const examplePatterns = extractPatterns(item.example || '', CODE_SNIPPET_RULES);
  return examplePatterns.length > 0
    ? { patterns: examplePatterns, patternsSource: 'example' }
    : { patterns: [], patternsSource: 'hint' };
}

// ── File Walker ───────────────────────────────────────────────────────────────
/** True for dotfiles/dot-directories, except `.env` (commonly holds real config worth scanning). */
function isHiddenEntry(name) {
  return name.startsWith('.') && name !== '.env';
}

/** True when a filename should never be scanned: an excluded lock/checksum manifest, a minified bundle, or a binary/non-text extension. */
function isSkippableFile(name) {
  if (EXCLUDE_FILES.has(name)) return true;
  if (name.endsWith('.min.js')) return true;
  return BINARY_EXTS.has(path.extname(name).toLowerCase());
}

// Documentation-only file types/names (prose formats, plus well-known
// top-level docs like README/CHANGELOG/LICENSE regardless of extension).
// These are never built or deployed as part of a running application, so a
// "violation" pattern (e.g. a hardcoded IP literal in a README badge link)
// found only in one of these can never be a real runtime issue. Excluded
// specifically from checkType:"violation" checks (see scanRepo) — regular
// positive-evidence checks still consider them, since e.g. an ADR/README
// genuinely can be legitimate evidence of documented intent.
const DOC_ONLY_EXTS = new Set(['.md', '.markdown', '.mdx', '.rst', '.adoc', '.asciidoc', '.txt']);
const DOC_ONLY_BASENAMES = /^(README|CHANGELOG|LICENSE|CONTRIBUTING|CODE_OF_CONDUCT|AUTHORS|NOTICE)(\..+)?$/i;

/** True when `filePath` is a documentation-only file (never built/deployed), irrelevant to a "violation" (anti-pattern) check. */
function isDocOnlyFile(filePath) {
  const base = path.basename(filePath);
  if (DOC_ONLY_BASENAMES.test(base)) return true;
  return DOC_ONLY_EXTS.has(path.extname(base).toLowerCase());
}

/**
 * Recursively collect all scannable text files under `dir`.
 */
function walkDir(dir) {
  const files = [];

  function walk(curr) {
    let entries;
    try { entries = fs.readdirSync(curr, { withFileTypes: true }); }
    catch { return; }

    for (const e of entries) {
      if (isHiddenEntry(e.name) || e.isSymbolicLink()) continue;
      const full = path.join(curr, e.name);
      if (e.isDirectory()) {
        if (!EXCLUDE_DIRS.has(e.name)) walk(full);
        continue;
      }
      if (!isSkippableFile(e.name)) files.push(full);
    }
  }

  walk(dir);
  return files;
}

// ── File Search ───────────────────────────────────────────────────────────────
/**
 * Compile one extracted pattern into a case-insensitive RegExp used to search
 * file contents.
 *
 * Patterns tagged with REGEX_PATTERN_PREFIX are an embedded regex source
 * (from an explicit "(regex: ...)" scan_hint) and are compiled as-is.
 *
 * Plain literal patterns are escaped AND edge-guarded with word-boundary
 * lookarounds. Without this guard, a short/generic literal like "HTTP",
 * "B3", or "APM" matches as a bare substring buried inside an unrelated
 * longer identifier, hash, or package name — e.g. "APM" inside
 * "soapMaxRate", "HTTP" inside the Go module "fasthttp", or "B3"/"DLQ"
 * inside a base64 checksum blob. That is the single biggest source of
 * false-positive "evidence": once a repo mixes several languages, lockfiles,
 * and generated code, coincidental substring collisions like these become
 * common. The guard is only applied on an edge when the pattern itself
 * starts/ends with a word character, so patterns that already start/end on
 * a natural delimiter (e.g. "/update", "@CircuitBreaker") are left alone on
 * that edge.
 */
function buildPatternRegex(pattern) {
  if (pattern.startsWith(REGEX_PATTERN_PREFIX)) {
    return new RegExp(pattern.slice(REGEX_PATTERN_PREFIX.length), 'i');
  }
  const escaped = pattern.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  const left  = /^\w/.test(pattern) ? String.raw`(?<!\w)` : '';
  const right = /\w$/.test(pattern) ? String.raw`(?!\w)`  : '';
  return new RegExp(left + escaped + right, 'i');
}

// Single-line comment prefixes recognized across the languages/config formats
// this tool scans (Shell/Python/YAML/dotenv "#", JS/Go/Java/C-family "//",
// SQL/Lua "--", ini/properties ";", LaTeX/some configs "%"). A commented-out
// line is not active code/config, so a pattern match on one is not real
// evidence (e.g. "#BOOTSTRAP_SERVER = 10.0.0.1:9093" being flagged as a live
// hardcoded-IP violation). Heuristic — doesn't catch block comments or
// trailing inline comments, only a line that IS a comment from its first
// non-whitespace character.
const LINE_COMMENT_PREFIXES = ['#', '//', '--', ';', '%'];

/** True when `line` is entirely a comment (starts with a recognized comment marker, ignoring leading whitespace). */
function isCommentLine(line) {
  const trimmed = line.trimStart();
  return LINE_COMMENT_PREFIXES.some((p) => trimmed.startsWith(p));
}

/**
 * Search a single file for an array of patterns.
 * Returns one evidence record per matched pattern (first matching line), with
 * `text` holding a short surrounding code block rather than just the bare line.
 */
function searchFile(filePath, patterns) {
  let stat;
  try { stat = fs.statSync(filePath); } catch { return []; }
  if (stat.size > DEFAULTS.maxFileBytes) return [];

  let content;
  try { content = fs.readFileSync(filePath, 'utf8'); }
  catch { return []; }

  const lines   = content.split('\n');
  const matched = [];
  const lang    = langForFile(filePath);

  for (const pattern of patterns) {
    let re;
    try { re = buildPatternRegex(pattern); }
    catch { continue; }

    for (let i = 0; i < lines.length; i++) {
      if (isCommentLine(lines[i])) continue;
      if (re.test(lines[i])) {
        const start = Math.max(0, i - EVIDENCE_CONTEXT_BEFORE);
        const end   = Math.min(lines.length, i + EVIDENCE_CONTEXT_AFTER + 1);
        const block = lines.slice(start, end)
          .map((l) => l.trimEnd().substring(0, EVIDENCE_MAX_LINE_CHARS))
          .join('\n');
        matched.push({
          pattern,
          file : filePath,
          line : i + 1,
          lang,
          text : block.substring(0, EVIDENCE_MAX_BLOCK_CHARS),
        });
        break; // one match per pattern per file is sufficient
      }
    }
  }

  return matched;
}

// ── Status Determination ──────────────────────────────────────────────────────
/**
 * Determine compliance status from scannable type, patterns count, and hit count.
 *
 * Most checklist items search for evidence of a *good* practice (e.g. retry
 * config, circuit breaker annotation) — finding it means compliance, finding
 * nothing means non-compliance. Rules:
 *   "doc"     → not_applicable  (requires architectural/manual review)
 *   no patterns → not_applicable  (couldn't extract patterns from hint)
 *   0 hits    → not_comply
 *   "partial" + any hits → partial_comply  (code evidence, but manual review still required)
 *   "code"    + hitRatio >= 0.30 → fully_comply
 *   "code"    + hitRatio  < 0.30 → partial_comply
 *
 * Items tagged checkType:"violation" instead search for an *anti-pattern*
 * (e.g. hardcoded IPs, exposed stack traces) — finding it means a confirmed
 * violation, but finding nothing is not proof of a violation, so it must not
 * be assumed non-compliant:
 *   no patterns → not_applicable  (couldn't extract a searchable pattern)
 *   any hits    → not_comply      (violation evidence found)
 *   0 hits      → fully_comply    (no violation evidence found)
 */
function determineStatus(scannable, patternCount, hitCount, checkType) {
  if (scannable === 'doc')  return 'not_applicable';
  if (patternCount === 0)   return 'not_applicable';

  if (checkType === 'violation') return hitCount > 0 ? 'not_comply' : 'fully_comply';

  if (hitCount === 0) return 'not_comply';
  if (scannable === 'partial') return 'partial_comply';

  // scannable === 'code'
  const ratio = hitCount / patternCount;
  return ratio >= 0.3 ? 'fully_comply' : 'partial_comply';
}

// ── Language Detection ──────────────────────────────────────────────────────
/** Resolve the display language name for a file path from its extension, or null if unrecognized. */
function langForFile(filePath) {
  return LANG_COLORS.get(path.extname(filePath).toLowerCase())?.name ?? null;
}

/**
 * Count source languages from file extensions.
 * Returns the top-5 languages sorted by file count, each with a % share.
 */
function detectLanguages(files) {
  const counts = new Map();
  for (const f of files) {
    const lang = LANG_COLORS.get(path.extname(f).toLowerCase());
    if (!lang) continue;
    const prev = counts.get(lang.name);
    counts.set(lang.name, { name: lang.name, color: lang.color, count: (prev?.count ?? 0) + 1 });
  }
  const total = [...counts.values()].reduce((s, v) => s + v.count, 0);
  if (total === 0) return [];
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map(({ name, color, count }) => ({ name, color, pct: Math.round((count / total) * 100) }));
}

// ── Database Engine Detection ────────────────────────────────────────────────
// Signatures that identify which database engine(s) a repo talks to, based on
// ORM dialect settings, driver package imports, or connection-string schemes.
const DB_SIGNATURES = [
  { name: 'PostgreSQL', regex: /dialect\s*:\s*['"]postgres['"]|require\(['"]pg['"]\)|from\s+['"]pg['"]|postgresql:\/\// },
  { name: 'MySQL',      regex: /dialect\s*:\s*['"]mysql['"]|require\(['"]mysql2?['"]\)|from\s+['"]mysql2?['"]/ },
  { name: 'MariaDB',    regex: /dialect\s*:\s*['"]mariadb['"]/ },
  { name: 'SQL Server', regex: /dialect\s*:\s*['"]mssql['"]|require\(['"]mssql['"]\)|require\(['"]tedious['"]\)/ },
  { name: 'SQLite',     regex: /dialect\s*:\s*['"]sqlite['"]|require\(['"]sqlite3?['"]\)/ },
  { name: 'MongoDB',    regex: /require\(['"]mongoose['"]\)|require\(['"]mongodb['"]\)|mongodb(\+srv)?:\/\// },
  { name: 'Redis',      regex: /require\(['"]ioredis['"]\)|require\(['"]redis['"]\)/ },
];

/** Detect which database engine(s) a repo uses by scanning file contents for driver/dialect signatures. */
function detectDatabases(files) {
  const found = new Set();
  for (const file of files) {
    if (found.size === DB_SIGNATURES.length) break;
    let stat;
    try { stat = fs.statSync(file); } catch { continue; }
    if (stat.size > DEFAULTS.maxFileBytes) continue;
    let content;
    try { content = fs.readFileSync(file, 'utf8'); } catch { continue; }
    for (const sig of DB_SIGNATURES) {
      if (!found.has(sig.name) && sig.regex.test(content)) found.add(sig.name);
    }
  }
  return [...found].sort((a, b) => a.localeCompare(b));
}

/** Load optional per-repo overrides from the scanned repo's OWN root
 *  (.resilience-scan.json — roles/type/itemIds/pairedRepo, same shape as
 *  one entry of the old multi-repo repos.json). Returns {} when absent or
 *  invalid — the scan still runs fine with default "scan every item"
 *  behavior in that case. */
function loadRepoConfig(rootDir) {
  const cfgPath = path.join(rootDir, '.resilience-scan.json');
  try {
    return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  } catch {
    return {};
  }
}

/**
 * Load checklist/ranking.json — EA/Ops priority overrides for a curated subset
 * of checklist items (colocated next to whichever checklist file was used).
 * Returns {} when not found or invalid; keyed by item id, e.g.
 *   { "E2E-002": { "eaPriority": "P0", "opsPriority": null } }
 */
function loadRanking(checklistFile) {
  const rankingPath = path.join(path.dirname(checklistFile), 'ranking.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(rankingPath, 'utf8'));
    return parsed.items ?? {};
  } catch {
    return {};
  }
}

/**
 * Compute the Final Verdict for a ranked checklist item, combining the
 * deterministic focus_verdict with the EA/Ops priority override:
 *   "Do First" when opsPriority is "Required", OR when focus_verdict is
 *   P0 and eaPriority is "P0"; "Optional" otherwise.
 */
function computeFinalVerdict(focusVerdict, eaPriority, opsPriority) {
  const isP0 = /^P0\b/.test(focusVerdict || '');
  return opsPriority === 'Required' || (isP0 && eaPriority === 'P0') ? 'Do First' : 'Optional';
}
/**
 * Focus a repo's scan on the "Do First" (most urgent EA/Ops-ranked) items:
 * count how many are applicable to this repo at all (excluding
 * not_applicable), and how many of those are still open (not yet
 * fully_comply) — the actionable subset a reviewer should tackle first.
 */
function computeDoFirstStats(items) {
  let open  = 0;
  let total = 0;
  for (const item of items) {
    if (item.finalVerdict !== 'Do First' || item.status === 'not_applicable') continue;
    total++;
    if (item.status !== 'fully_comply') open++;
  }
  return { open, total };
}
// ── Helm naming-convention pairing ───────────────────────────────────────────
// Helm chart repos only carry deployment config (YAML), so only checklist
// items that are actually verifiable from a Helm chart are scanned: avoiding
// hardcoded static IPs (favouring DNS/service-discovery) and health probes.
const INFRA_CONFIG_ITEM_IDS = ['CALLER-016', 'CALLER-017', 'CALLER-018', 'CALLER-019', 'CALLER-023'];

/** True when a repo name follows the Helm chart naming convention (helm- / helm_ prefix). */
function isHelmRepoName(repoName) {
  return /^helm[-_]/i.test(repoName);
}

/** Strip the helm- / helm_ prefix from a repo name. */
function stripHelmPrefix(repoName) {
  return repoName.replace(/^helm[-_]/i, '');
}

/** Strip common branch/environment suffixes so repo names can be compared by base stem. */
function stripEnvSuffix(repoName) {
  return repoName.replace(/-(main|master|develop|dev|sit|uat|prod|production|stg|stage|qa|test)$/i, '');
}

/**
 * Resolve the effective scan config for a repo, applying Helm naming-convention
 * inference when no explicit `repos.json` entry (or a partial one) exists.
 *
 * Rules:
 *   - Explicit fields in repos.json always win.
 *   - Non-Helm repos are returned unchanged (untouched repos keep "scan all" default).
 *   - Helm repos default to type "Helm", are paired by name stem to the sibling
 *     app repo (for display), and are restricted to INFRA_CONFIG_ITEM_IDS —
 *     the checklist items that are meaningfully checkable from chart YAML
 *     (static IP / DNS / service-discovery / health probes) rather than the
 *     full application role set.
 */
function resolveRepoConfig(repoName, allRepoNames, reposConfig) {
  const explicit = reposConfig[repoName] ?? {};
  if (!isHelmRepoName(repoName)) return explicit;

  const stem   = stripEnvSuffix(stripHelmPrefix(repoName));
  const paired = allRepoNames.find(
    (r) => r !== repoName && !isHelmRepoName(r) && stripEnvSuffix(r) === stem,
  ) ?? null;

  return {
    type      : explicit.type      ?? 'Helm',
    roles     : explicit.roles     ?? [],
    itemIds   : explicit.itemIds   ?? INFRA_CONFIG_ITEM_IDS,
    pairedRepo: explicit.pairedRepo ?? paired,
  };
}

/** True when `item` should be scanned given this repo's role filter and/or item allowlist. */
function isItemApplicable(item, repoRoles, itemIds) {
  if (repoRoles.includes(item.role)) return true;
  return Boolean(itemIds) && itemIds.includes(item.id);
}

// ── Repo Scanner ──────────────────────────────────────────────────────────────
/**
 * Scan one repository against all checklist items.
 * repoConfig.roles   — array of role strings this repo covers; null/absent = scan all.
 * repoConfig.itemIds — array of specific checklist IDs to scan in addition to roles
 *                      (used for Helm/config repos that only cover a few items).
 * repoConfig.type    — display label (e.g. "API", "Helm", "CI/CD").
 * ranking            — EA/Ops priority overrides keyed by item id (see loadRanking).
 */
function scanRepo(repoPath, checklistItems, rootDir, repoConfig, ranking) {
  const allFiles   = walkDir(repoPath);
  const languages  = detectLanguages(allFiles);
  const databases  = detectDatabases(allFiles);
  const configRoles = repoConfig?.roles ?? null; // null = no config → scan all items
  // Auto-add the DATABASE role when a DB engine was detected but repos.json didn't list it,
  // so DB-related checklist items get scanned and the DATABASE tag shows up in the UI.
  const repoRoles  = configRoles !== null && databases.length > 0 && !configRoles.includes('DATABASE')
    ? [...configRoles, 'DATABASE']
    : configRoles;
  const itemIds    = repoConfig?.itemIds ?? null;
  const repoType   = repoConfig?.type ?? null;
  const pairedRepo = repoConfig?.pairedRepo ?? null;

  const items = checklistItems.map((item) => {
    const { patterns, patternsSource } = extractItemPatterns(item);
    const rank = ranking?.[item.id] ?? null;

    const base = {
      id              : item.id,
      role            : item.role,
      subsection      : item.subsection,
      item            : item.item,
      example         : item.example,
      severity        : item.severity,
      priority        : item.priority,
      focusScore      : item.focus_score,
      focusVerdict    : item.focus_verdict,
      eaPriority      : rank?.eaPriority ?? null,
      opsPriority     : rank?.opsPriority ?? null,
      finalVerdict    : rank ? computeFinalVerdict(item.focus_verdict, rank.eaPriority, rank.opsPriority) : null,
      scannable       : item.scannable,
      scanHint        : item.scan_hint,
      patternsSearched: patterns,
      patternsSource  : patternsSource === 'example' ? 'example' : null,
    };

    // Items outside this repo's configured roles/allowlist → not_applicable
    const skipItem = repoRoles !== null && !isItemApplicable(item, repoRoles, itemIds);
    if (skipItem) return { ...base, patternsSearched: [], status: 'not_applicable', evidence: [] };

    if (item.scannable === 'doc' || patterns.length === 0) {
      return { ...base, status: 'not_applicable', evidence: [] };
    }

    // Collect pattern matches across all files in this repo. "violation"
    // checks (anti-patterns like hardcoded IPs) never consider doc-only
    // files — they're never built/deployed, so a match there can't be a
    // real runtime issue (e.g. an IP in a README badge link).
    const searchableFiles = item.checkType === 'violation'
      ? allFiles.filter((f) => !isDocOnlyFile(f))
      : allFiles;
    const allMatches = [];
    for (const file of searchableFiles) {
      for (const m of searchFile(file, patterns)) {
        allMatches.push({
          pattern : m.pattern,
          file    : path.relative(rootDir, m.file).replaceAll('\\', '/'),
          line    : m.line,
          lang    : m.lang,
          text    : m.text,
        });
      }
    }

    const hitCount = new Set(allMatches.map((m) => m.pattern)).size;
    const status   = determineStatus(item.scannable, patterns.length, hitCount, item.checkType);

    // Deduplicate evidence: one entry per matched pattern, max 8 entries
    const seenPat = new Set();
    const evidence = allMatches
      .filter((m) => { if (seenPat.has(m.pattern)) { return false; } seenPat.add(m.pattern); return true; })
      .slice(0, 8);

    return { ...base, status, evidence };
  });

  // Compute per-repo summary
  const summary = { fully_comply: 0, partial_comply: 0, not_comply: 0, not_applicable: 0 };
  for (const r of items) summary[r.status]++;

  const denom = summary.fully_comply + summary.partial_comply + summary.not_comply;
  // No applicable items at all → nothing failed, so treat as fully compliant.
  const score = denom > 0
    ? Math.round(((summary.fully_comply + summary.partial_comply * 0.5) / denom) * 100)
    : 100;
  const doFirst = computeDoFirstStats(items);

  return {
    name      : path.basename(repoPath),
    path      : path.relative(rootDir, repoPath).replaceAll('\\', '/'),
    fileCount : allFiles.length,
    languages,
    databases,
    repoRoles : repoRoles ?? [],
    repoType,
    pairedRepo,
    items,
    summary   : { ...summary, score, doFirstOpen: doFirst.open, doFirstTotal: doFirst.total },
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────

/** Parse CLI arguments; returns { repoName, appName, checklistFile, roles, type }. */
function parseArgs(argv) {
  const args = argv.slice(2);
  const parsed = {
    repoName     : null,
    appName      : null,
    checklistFile: DEFAULTS.checklist,
    roles        : null,
    type         : null,
  };
  const FLAG_KEYS = {
    '--repo'     : 'repoName',
    '--app'      : 'appName',
    '--checklist': 'checklistFile',
    '--roles'    : 'roles',
    '--type'     : 'type',
  };
  for (let i = 0; i < args.length; i++) {
    const key = FLAG_KEYS[args[i]];
    if (!key || !args[i + 1]) continue;
    const value = args[++i];
    parsed[key] = key === 'roles' ? value.split(',').map((s) => s.trim()).filter(Boolean) : value;
  }
  return parsed;
}

/**
 * Persist the scan result for this ONE repo to the report directory.
 * Filename key is "<app>" when repo === app (the common case — a lone repo
 * IS its own app), or "<app>__<repo>" when --app explicitly groups several
 * distinct repos together — this keeps each repo's own output file
 * independently archived/superseded without ever clobbering a sibling
 * repo's still-current result that happens to share the same --app label.
 * (An aggregator's report.js merges every file per app back together — see
 * findScanResultFiles/buildCombinedData there.)
 */
function saveResult(app, repo, checklist, checklistFile, repoResult) {
  const fileKey = repo === app ? app : `${app}__${repo}`;
  const output = {
    scanMeta: {
      scanDate        : new Date().toISOString(),
      app,
      repo,
      checklistFile   : checklistFile.replaceAll('\\', '/'),
      checklistSpec   : checklist.spec,
      checklistVersion: checklist.version,
      totalItems      : checklist.items.length,
    },
    repos: [repoResult],
  };

  if (!fs.existsSync(DEFAULTS.reportDir)) {
    fs.mkdirSync(DEFAULTS.reportDir, { recursive: true });
  }

  // Archive any existing scan-result for this exact repo (never a sibling
  // that merely shares the same --app label) before writing the new one.
  const existing = fs.readdirSync(DEFAULTS.reportDir)
    .filter((f) => f.startsWith(`scan-result-${fileKey}-`) && f.endsWith('.json'));
  if (existing.length > 0) {
    if (!fs.existsSync(DEFAULTS.backupDir)) {
      fs.mkdirSync(DEFAULTS.backupDir, { recursive: true });
    }
    for (const f of existing) {
      fs.renameSync(
        path.join(DEFAULTS.reportDir, f),
        path.join(DEFAULTS.backupDir, f),
      );
      console.log(`  ↩  Archived: ${path.join(DEFAULTS.backupDir, f)}`);
    }
  }

  const ts      = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
  const outFile = path.join(DEFAULTS.reportDir, `scan-result-${fileKey}-${ts}.json`);
  fs.writeFileSync(outFile, JSON.stringify(output, null, 2));
  console.log(`  ✓  Saved: ${outFile}`);
}

/**
 * Print a consolidated "Do First" focus list for this repo: the EA/Ops-
 * ranked items that are still not fully compliant, so the most urgent gaps
 * are visible straight from the CLI without opening the HTML report.
 */
function printFocusList(app, repoResult) {
  const open = repoResult.items.filter(
    (item) => item.finalVerdict === 'Do First' && item.status !== 'fully_comply' && item.status !== 'not_applicable',
  );
  if (open.length === 0) {
    console.log('\n✓  No open "Do First" items in this repo.');
    return;
  }

  console.log(`\n⚑  Focus list — ${open.length} "Do First" item(s) not yet fully compliant:`);
  console.log(`\n  ${app} / ${repoResult.name}`);
  for (const item of open) {
    const mark = item.status === 'not_comply' ? '✗' : '~';
    console.log(`    ${mark} ${item.id.padEnd(10)} (${item.role})  ${item.item}`);
  }
  console.log('');
}

function main() {
  const { repoName: repoArg, appName: appArg, checklistFile, roles, type } = parseArgs(process.argv);
  const rootDir  = process.cwd();
  const repoName = repoArg || path.basename(rootDir);
  const appName  = appArg  || repoName;

  // Load checklist
  let checklist;
  try {
    checklist = JSON.parse(fs.readFileSync(checklistFile, 'utf8'));
  } catch (err) {
    console.error(`Failed to load checklist: ${checklistFile}\n${err.message}`);
    process.exit(1);
  }
  console.log(`\nChecklist : ${checklist.spec} v${checklist.version}`);
  console.log(`Items     : ${checklist.items.length}`);
  const appSuffix = appName !== repoName ? `  (app: ${appName})` : '';
  console.log(`Repo      : ${repoName}${appSuffix}`);

  const ranking = loadRanking(checklistFile);
  if (Object.keys(ranking).length > 0) {
    console.log(`Ranking   : ${Object.keys(ranking).length} EA/Ops-ranked items loaded from ranking.json`);
  }

  // Resolve this repo's role/type config: CLI flags override
  // .resilience-scan.json, which overrides Helm-naming auto-detection,
  // which falls back to "scan every checklist item" (see resolveRepoConfig).
  const fileConfig = loadRepoConfig(rootDir);
  const overrides  = {};
  if (roles) overrides.roles = roles;
  if (type)  overrides.type  = type;
  const repoConfig = resolveRepoConfig(repoName, [repoName], { [repoName]: { ...fileConfig, ...overrides } });

  process.stdout.write(`\n▶  ${repoName.padEnd(42)}`);
  const repoResult = { ...scanRepo(rootDir, checklist.items, rootDir, repoConfig, ranking), name: repoName, path: '(standalone scan)' };
  const s = repoResult.summary;
  console.log(
    `${String(repoResult.fileCount).padStart(4)} files  ` +
    `✓ ${String(s.fully_comply).padStart(3)}  ` +
    `~ ${String(s.partial_comply).padStart(3)}  ` +
    `✗ ${String(s.not_comply).padStart(3)}  ` +
    `N/A ${String(s.not_applicable).padStart(3)}  ` +
    `⚑ DoFirst ${String(s.doFirstOpen).padStart(2)}/${String(s.doFirstTotal).padEnd(2)}  ` +
    `score ${s.score}%`,
  );

  saveResult(appName, repoName, checklist, checklistFile, repoResult);
  printFocusList(appName, repoResult);

  console.log('\nDone. Run: node .github/skills/network-resilience-scan/scripts/report.js  for a single-repo HTML report,');
  console.log('or copy the new report/scan-result-*.json into your aggregator repo (e.g. AssessmentReport) report/ folder and run report.js there.\n');
}

main();
