import { execFile } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const MAX_DIFF_LINES = 1200;
const MAX_DIFF_BYTES = 128 * 1024;
const MAX_SCAN_DIRS = 200;
const EMPTY_TREE_HASH = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const PALETTE_SIZE = 8;

const SCAN_IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'target',
  'build',
  'dist',
  'out',
  '.venv',
  'venv',
  '__pycache__',
  '.idea',
  '.vscode',
  '.gradle',
  '.mvn',
  '.next',
  '.nuxt',
  '.turbo',
  '.gemini',
]);

const writeQueues = new Map();

/**
 * Convert a `file://` URI or local filesystem path into a normalized absolute path.
 */
export function toLocalPath(uriOrPath) {
  if (!uriOrPath) return null;
  const str = String(uriOrPath).trim();
  if (!str) return null;
  if (str === '~') return homedir();
  if (str.startsWith('~/')) return resolve(homedir(), str.slice(2));
  if (str.startsWith('file://')) {
    try {
      return fileURLToPath(str);
    } catch {
      return resolve(str.replace(/^file:\/\/\/?/, '/'));
    }
  }
  return resolve(str);
}

/**
 * Execute `git` with `-c core.quotepath=false` and non-interactive environment.
 */
export async function runGit(cwd, args, { timeout = 15000 } = {}) {
  const { stdout, stderr } = await execFileAsync(
    'git',
    ['-c', 'core.quotepath=false', ...args],
    {
      cwd,
      maxBuffer: 8 * 1024 * 1024,
      timeout,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        LC_ALL: 'C',
      },
    }
  );
  return { stdout: stdout || '', stderr: stderr || '' };
}

/**
 * Validate that `relPath` stays strictly inside `repoRoot` and cannot inject flags.
 */
export function resolveInsideRepo(repoRoot, relPath) {
  if (typeof relPath !== 'string' || !relPath.trim()) {
    throw new Error('无效的文件路径');
  }
  if (relPath.includes('\0')) {
    throw new Error('路径包含非法空字符');
  }
  if (isAbsolute(relPath)) {
    throw new Error('不允许使用绝对路径，请传入仓库相对路径');
  }
  const rootReal = realpathSync(repoRoot);
  const target = resolve(rootReal, relPath);
  if (target !== rootReal && !target.startsWith(rootReal + sep)) {
    throw new Error(`路径越界: ${relPath}`);
  }
  const normalizedRel = relative(rootReal, target).split(sep).join('/');
  if (!normalizedRel || normalizedRel === '..' || normalizedRel.startsWith('../')) {
    throw new Error(`路径越界: ${relPath}`);
  }
  return { fullPath: target, relPath: normalizedRel };
}

/**
 * Reject flags or malformed ref names before passing to git.
 */
export function assertSafeRef(ref) {
  if (typeof ref !== 'string' || !ref.trim()) {
    throw new Error('无效的 Git 引用名');
  }
  const trimmed = ref.trim();
  if (
    trimmed.startsWith('-') ||
    trimmed.includes('\0') ||
    trimmed.includes('..') ||
    /[\s~^:?*[\]\\]/.test(trimmed) ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    throw new Error(`非法的 Git 引用名: ${ref}`);
  }
  return trimmed;
}

/**
 * Validate a 4–64 character hex commit hash.
 */
export function assertSafeCommitHash(hash) {
  if (typeof hash !== 'string' || !/^[0-9a-fA-F]{4,64}$/.test(hash.trim())) {
    throw new Error(`非法的 Commit Hash: ${hash}`);
  }
  return hash.trim();
}

/**
 * Serialize write operations per repository and guard against `.git/index.lock`.
 */
export async function withRepoWriteLock(repoRoot, fn) {
  const key = realpathSync(repoRoot);
  const prev = writeQueues.get(key) || Promise.resolve();
  let release;
  const next = new Promise((res) => {
    release = res;
  });
  const chained = prev.then(() => next);
  writeQueues.set(key, chained);

  await prev;
  try {
    const { stdout: gitDirRaw } = await runGit(key, ['rev-parse', '--git-dir']);
    const gitDir = resolve(key, gitDirRaw.trim());
    if (existsSync(join(gitDir, 'index.lock'))) {
      throw new Error(
        '仓库正被外部进程（如 IntelliJ IDEA 或 Agent）锁定（.git/index.lock），请稍后重试'
      );
    }
    return await fn(key, gitDir);
  } finally {
    release();
    if (writeQueues.get(key) === chained) {
      writeQueues.delete(key);
    }
  }
}

/**
 * Resolve whether `inputPath` belongs to a Git repository (including worktrees).
 */
export async function resolveRepoContext(inputPath) {
  const local = toLocalPath(inputPath);
  if (!local || !existsSync(local)) {
    return { isGitRepo: false, inputPath: local || '' };
  }
  try {
    const stat = statSync(local);
    const cwd = stat.isDirectory() ? local : resolve(local, '..');
    const { stdout: topRaw } = await runGit(cwd, ['rev-parse', '--show-toplevel']);
    const repoRoot = realpathSync(topRaw.trim());
    const { stdout: commonRaw } = await runGit(repoRoot, ['rev-parse', '--git-common-dir']);
    const { stdout: gitDirRaw } = await runGit(repoRoot, ['rev-parse', '--git-dir']);
    const commonDir = resolve(repoRoot, commonRaw.trim());
    const gitDir = resolve(repoRoot, gitDirRaw.trim());
    return {
      isGitRepo: true,
      repoRoot,
      gitDir,
      commonDir,
      isWorktree: commonDir !== gitDir,
      name: basename(repoRoot) || repoRoot,
    };
  } catch {
    return { isGitRepo: false, inputPath: local };
  }
}

function capDiffText(rawDiff) {
  if (!rawDiff) {
    return { diff: '', truncated: false, binary: false, totalLines: 0 };
  }
  if (/^Binary files .* differ$/m.test(rawDiff) || /^GIT binary patch$/m.test(rawDiff)) {
    return { diff: rawDiff.trim(), truncated: false, binary: true, totalLines: 1 };
  }
  let text = rawDiff;
  let truncated = false;
  if (Buffer.byteLength(text, 'utf8') > MAX_DIFF_BYTES) {
    text = Buffer.from(text, 'utf8').subarray(0, MAX_DIFF_BYTES).toString('utf8');
    const lastNl = text.lastIndexOf('\n');
    if (lastNl > 0) text = text.slice(0, lastNl);
    truncated = true;
  }
  const lines = text.split('\n');
  const totalLines = lines.length;
  if (lines.length > MAX_DIFF_LINES) {
    text = lines.slice(0, MAX_DIFF_LINES).join('\n');
    truncated = true;
  }
  return { diff: text, truncated, binary: false, totalLines };
}

function parsePorcelainV2Status(stdout) {
  const tokens = stdout.split('\0');
  let branch = '';
  let head = '';
  let upstream = '';
  let ahead = 0;
  let behind = 0;
  const staged = [];
  const unstaged = [];
  const untracked = [];
  const conflicted = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;

    if (token.startsWith('# ')) {
      if (token.startsWith('# branch.oid ')) {
        const val = token.slice('# branch.oid '.length).trim();
        head = val === '(initial)' ? '' : val;
      } else if (token.startsWith('# branch.head ')) {
        branch = token.slice('# branch.head '.length).trim();
      } else if (token.startsWith('# branch.upstream ')) {
        upstream = token.slice('# branch.upstream '.length).trim();
      } else if (token.startsWith('# branch.ab ')) {
        const m = token.match(/\+(\d+)\s+-(\d+)/);
        if (m) {
          ahead = parseInt(m[1], 10);
          behind = parseInt(m[2], 10);
        }
      }
      continue;
    }

    if (token.startsWith('? ')) {
      const path = token.slice(2);
      untracked.push({ path, status: '?', scope: 'untracked', additions: null, deletions: null });
      continue;
    }

    if (token.startsWith('! ')) {
      continue;
    }

    if (token.startsWith('u ')) {
      // u <XY> <sub> <m1> <m2> <m3> <mW> <h1> <h2> <h3> <path>
      const parts = token.split(' ');
      const xy = parts[1] || 'UU';
      const path = parts.slice(10).join(' ');
      conflicted.push({ path, status: xy, scope: 'conflicted', additions: null, deletions: null });
      continue;
    }

    if (token.startsWith('1 ')) {
      // 1 <XY> <sub> <mH> <mI> <mW> <hH> <hI> <path>
      const parts = token.split(' ');
      const xy = parts[1] || '..';
      const path = parts.slice(8).join(' ');
      const x = xy[0];
      const y = xy[1];
      if (x && x !== '.') {
        staged.push({ path, status: x, scope: 'staged', additions: 0, deletions: 0 });
      }
      if (y && y !== '.') {
        unstaged.push({ path, status: y, scope: 'unstaged', additions: 0, deletions: 0 });
      }
      continue;
    }

    if (token.startsWith('2 ')) {
      // 2 <XY> <sub> <mH> <mI> <mW> <hH> <hI> <X><score> <path>\0<origPath>
      const parts = token.split(' ');
      const xy = parts[1] || '..';
      const path = parts.slice(9).join(' ');
      const oldPath = tokens[i + 1] || '';
      i += 1; // Consume extra NUL-terminated origPath token
      const x = xy[0];
      const y = xy[1];
      if (x && x !== '.') {
        staged.push({ path, oldPath, status: x, scope: 'staged', additions: 0, deletions: 0 });
      }
      if (y && y !== '.') {
        unstaged.push({ path, oldPath, status: y, scope: 'unstaged', additions: 0, deletions: 0 });
      }
    }
  }

  return { branch, head, upstream, ahead, behind, staged, unstaged, untracked, conflicted };
}

function parseNumstatZ(stdout) {
  const stats = new Map();
  if (!stdout) return stats;
  const tokens = stdout.split('\0');
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok) continue;
    const match = tok.match(/^(\d+|-)\t(\d+|-)\t(.*)$/);
    if (!match) continue;
    const binary = match[1] === '-' || match[2] === '-';
    const additions = binary ? null : parseInt(match[1], 10);
    const deletions = binary ? null : parseInt(match[2], 10);
    let filePath = match[3];
    if (filePath === '' && i + 2 < tokens.length) {
      // Rename in -z mode: "<add>\t<del>\t\0<oldPath>\0<newPath>"
      filePath = tokens[i + 2];
      i += 2;
    }
    stats.set(filePath, { additions, deletions, binary });
  }
  return stats;
}

/**
 * Retrieve repository summary, counts, stash count, and lightweight fingerprint.
 */
export async function getRepoSummary(repoRoot) {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) {
    throw new Error(`不是有效的 Git 仓库: ${repoRoot}`);
  }
  const root = ctx.repoRoot;
  const [statusRes, stashRes, remoteRes] = await Promise.all([
    runGit(root, ['status', '--porcelain=v2', '--branch', '-z']),
    runGit(root, ['stash', 'list']).catch(() => ({ stdout: '' })),
    runGit(root, ['remote']).catch(() => ({ stdout: '' })),
  ]);

  const parsed = parsePorcelainV2Status(statusRes.stdout);
  const detached = parsed.branch === '(detached)';
  const branchLabel = detached
    ? `HEAD (${parsed.head ? parsed.head.slice(0, 7) : 'unborn'})`
    : parsed.branch === '(initial)'
      ? 'main (unborn)'
      : parsed.branch;

  const stashCount = stashRes.stdout
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean).length;
  const hasRemote = Boolean(remoteRes.stdout.trim());
  const dirtyCount =
    parsed.staged.length +
    parsed.unstaged.length +
    parsed.untracked.length +
    parsed.conflicted.length;

  const fingerprint = [
    parsed.head,
    parsed.branch,
    parsed.ahead,
    parsed.behind,
    stashCount,
    statusRes.stdout.length,
    statusRes.stdout,
  ].join('|');

  return {
    repoRoot: root,
    name: ctx.name,
    isWorktree: ctx.isWorktree,
    branch: branchLabel,
    rawBranch: parsed.branch,
    detached,
    head: parsed.head,
    shortHead: parsed.head ? parsed.head.slice(0, 7) : '',
    upstream: parsed.upstream,
    ahead: parsed.ahead,
    behind: parsed.behind,
    stagedCount: parsed.staged.length,
    unstagedCount: parsed.unstaged.length,
    untrackedCount: parsed.untracked.length,
    conflictedCount: parsed.conflicted.length,
    dirtyCount,
    stashCount,
    hasRemote,
    fingerprint,
  };
}

/**
 * Discover all Git repositories across workspace roots, submodules, and depth-2 subdirectories.
 */
export async function discoverRepos(workspaceRoots = [], extraRoots = []) {
  const candidates = [
    ...(Array.isArray(workspaceRoots) ? workspaceRoots : []).map((raw) => ({
      raw,
      local: toLocalPath(raw),
      isExtra: false,
    })),
    ...(Array.isArray(extraRoots) ? extraRoots : []).map((raw) => ({
      raw,
      local: toLocalPath(raw),
      isExtra: true,
    })),
  ].filter((c) => c.local && existsSync(c.local));

  const seenRoots = new Map(); // realpath -> { displayPath, isExtra, sourceExtraRoot }

  async function tryAddRepo(candidateDir, displayBase, isExtra, sourceExtraRoot) {
    const ctx = await resolveRepoContext(candidateDir);
    if (!ctx.isGitRepo) return null;
    if (!seenRoots.has(ctx.repoRoot)) {
      const rel = displayBase ? relative(displayBase, ctx.repoRoot) : '';
      seenRoots.set(ctx.repoRoot, {
        displayPath: rel && !rel.startsWith('..') ? rel : basename(ctx.repoRoot),
        isExtra: Boolean(isExtra),
        sourceExtraRoot: isExtra ? String(sourceExtraRoot || '') : '',
      });
    }
    return ctx.repoRoot;
  }

  for (const { raw, local: inputDir, isExtra } of candidates) {
    let stat;
    try {
      stat = statSync(inputDir);
    } catch {
      continue;
    }
    const baseDir = stat.isDirectory() ? inputDir : resolve(inputDir, '..');
    const directRoot = await tryAddRepo(baseDir, null, isExtra, raw);

    // Check submodules if baseDir is a repo
    if (directRoot) {
      try {
        const { stdout } = await runGit(directRoot, ['submodule', 'status', '--recursive']);
        for (const line of stdout.split('\n')) {
          const m = line.trim().match(/^[+-U ]?[0-9a-f]+\s+(\S+)/);
          if (m) {
            await tryAddRepo(join(directRoot, m[1]), directRoot, isExtra, raw);
          }
        }
      } catch {
        // Ignore submodule errors
      }
    }

    // Bounded depth-2 directory scan for sibling sub-project repos
    const queue = [{ dir: baseDir, depth: 0 }];
    let scanned = 0;
    while (queue.length > 0 && scanned < MAX_SCAN_DIRS) {
      const { dir, depth } = queue.shift();
      if (depth >= 2) continue;

      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (SCAN_IGNORED_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
        scanned += 1;
        if (scanned > MAX_SCAN_DIRS) break;

        const subDir = join(dir, entry.name);
        if (existsSync(join(subDir, '.git'))) {
          await tryAddRepo(subDir, baseDir, isExtra, raw);
        } else if (depth + 1 < 2) {
          queue.push({ dir: subDir, depth: depth + 1 });
        }
      }
    }
  }

  const summaries = await Promise.all(
    Array.from(seenRoots.entries()).map(async ([repoRoot, meta]) => {
      try {
        const s = await getRepoSummary(repoRoot);
        return {
          ...s,
          displayPath: meta.displayPath,
          isExtra: meta.isExtra,
          sourceExtraRoot: meta.sourceExtraRoot,
        };
      } catch {
        return null;
      }
    })
  );

  return summaries
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

const SYNTHETIC_REMOTE_REF_PATTERNS = [
  /^(?:merge-requests|pull-requests|pull)\/\d+(?:\/(?:head|merge|from|train|base))?$/i,
  /^(?:mrs|prs)\/\d+(?:\/(?:head|merge|from|train|base))?$/i,
  /^(?:mr|pr)\/\d+\/(?:head|merge|from|train|base)$/i,
  /^changes\/\d+\/\d+\/\d+$/i,
  /^keep-around\/[0-9a-f]{40}$/i,
];

function compileRefspecPattern(dstPattern) {
  const escaped = dstPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.+');
  return new RegExp(`^${escaped}$`);
}

function isSyntheticRemoteRef(fullRef, configuredRemotes = []) {
  if (!fullRef || !fullRef.startsWith('refs/remotes/')) return false;
  const shortName = fullRef.slice('refs/remotes/'.length);
  if (!shortName || shortName === 'HEAD' || shortName.endsWith('/HEAD')) return true;

  if (SYNTHETIC_REMOTE_REF_PATTERNS.some((re) => re.test(shortName))) return true;

  let subPath = '';
  for (const remote of configuredRemotes) {
    const prefix = `${remote}/`;
    if (shortName.startsWith(prefix)) {
      subPath = shortName.slice(prefix.length);
      break;
    }
  }
  if (!subPath) {
    const slashIdx = shortName.indexOf('/');
    if (slashIdx > 0) subPath = shortName.slice(slashIdx + 1);
  }
  return Boolean(subPath && SYNTHETIC_REMOTE_REF_PATTERNS.some((re) => re.test(subPath)));
}

/**
 * Resolve configured remotes and non-branch fetch refspecs (e.g. GitLab MR / GitHub PR refs)
 * so remote branch lists and commit graph decorations only show real branches.
 */
async function getRemoteRefFilter(root) {
  const [remotesRes, fetchRes] = await Promise.all([
    runGit(root, ['remote']).catch(() => ({ stdout: '' })),
    runGit(root, ['config', '--get-regexp', '^remote\\..*\\.fetch$']).catch(() => ({ stdout: '' })),
  ]);

  const configuredRemotes = remotesRes.stdout
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const branchFetchDsts = new Set();
  const nonBranchFetchDsts = [];

  for (const rawLine of fetchRes.stdout.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const spaceIdx = line.search(/\s+/);
    if (spaceIdx === -1) continue;
    const refspec = line.slice(spaceIdx).trim();
    if (!refspec || refspec.startsWith('^')) continue;
    const colonIdx = refspec.indexOf(':');
    if (colonIdx === -1) continue;
    const src = refspec.slice(0, colonIdx).replace(/^\+/, '').trim();
    const dst = refspec.slice(colonIdx + 1).trim();
    if (!src || !dst.startsWith('refs/remotes/')) continue;

    if (src.startsWith('refs/heads/') || src === 'refs/heads') {
      branchFetchDsts.add(dst);
    } else if (src !== '*' && src !== 'refs/*') {
      nonBranchFetchDsts.push(dst);
    }
  }

  const excludedDsts = [...new Set(nonBranchFetchDsts.filter((dst) => !branchFetchDsts.has(dst)))];
  const excludedPatterns = excludedDsts.map(compileRefspecPattern);

  const isRealRemoteRef = (fullRef) => {
    if (!fullRef || !fullRef.startsWith('refs/remotes/')) return false;
    if (
      configuredRemotes.length > 0 &&
      !configuredRemotes.some((r) => fullRef.startsWith(`refs/remotes/${r}/`))
    ) {
      return false;
    }
    if (excludedPatterns.some((re) => re.test(fullRef))) return false;
    if (isSyntheticRemoteRef(fullRef, configuredRemotes)) return false;
    return true;
  };

  return { configuredRemotes, excludedDsts, isRealRemoteRef };
}

/**
 * List local and remote branches.
 */
export async function getBranches(repoRoot) {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) throw new Error('非 Git 仓库');
  const root = ctx.repoRoot;
  const fmt =
    '%(HEAD)\x1f%(refname)\x1f%(refname:short)\x1f%(symref)\x1f%(objectname:short)\x1f%(upstream:short)\x1f%(upstream:track,nobracket)\x1f%(committerdate:relative)\x1f%(worktreepath)\x1f%(subject)';

  const [localRes, mergedRes, remoteFilter] = await Promise.all([
    runGit(root, ['for-each-ref', `--format=${fmt}`, '--sort=-committerdate', 'refs/heads']),
    runGit(root, ['for-each-ref', '--merged=HEAD', '--format=%(refname:short)', 'refs/heads']).catch(() => ({
      stdout: '',
    })),
    getRemoteRefFilter(root),
  ]);

  const mergedSet = new Set(
    (mergedRes.stdout || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const remotePrefixes =
    remoteFilter.configuredRemotes.length > 0
      ? remoteFilter.configuredRemotes.map((r) => `refs/remotes/${r}`)
      : ['refs/remotes'];
  const remoteRes = await runGit(root, [
    'for-each-ref',
    `--format=${fmt}`,
    '--sort=-committerdate',
    ...remotePrefixes,
  ]);

  const parseLines = (stdout, isRemote) =>
    stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [
          headMark,
          fullRef,
          shortName,
          symref,
          hash,
          upstream,
          track,
          relDate,
          worktreePath,
          ...subjParts
        ] = line.split('\x1f');
        const name =
          isRemote && fullRef?.startsWith('refs/remotes/')
            ? fullRef.slice('refs/remotes/'.length)
            : shortName;
        const isCurrent = headMark === '*';
        const wtPath = isRemote ? '' : worktreePath || '';
        const cleanTrack = track || '';
        return {
          current: isCurrent,
          fullRef: fullRef || '',
          symref: symref || '',
          name,
          hash,
          upstream: upstream || '',
          track: cleanTrack,
          upstreamGone: !isRemote && /\bgone\b/i.test(cleanTrack),
          merged: !isRemote && mergedSet.has(name),
          worktreePath: wtPath,
          inOtherWorktree: !isRemote && !isCurrent && Boolean(wtPath),
          relDate: relDate || '',
          subject: subjParts.join('\x1f'),
          isRemote,
        };
      })
      .filter((b) => {
        if (b.symref || b.name.endsWith('/HEAD')) return false;
        if (isRemote && !remoteFilter.isRealRemoteRef(b.fullRef)) return false;
        return true;
      })
      .map(({ fullRef, symref, ...rest }) => rest);

  const local = parseLines(localRes.stdout, false);
  const remote = parseLines(remoteRes.stdout, true);
  const current = local.find((b) => b.current)?.name || '';

  return { current, local, remote };
}

/**
 * Deterministic multi-lane SVG graph layout for commits in topological order.
 */
export function computeGraphLayout(commits) {
  let lanes = []; // commit hash expected next in each column (or null)
  let laneColors = []; // color index per column
  let nextColor = 0;
  let maxLanes = 1;

  const allocColor = () => {
    const c = nextColor % PALETTE_SIZE;
    nextColor += 1;
    return c;
  };

  const enriched = commits.map((commit) => {
    const prevLanes = [...lanes];
    const prevColors = [...laneColors];

    let lane = prevLanes.indexOf(commit.hash);
    if (lane === -1) {
      lane = prevLanes.indexOf(null);
      if (lane === -1) lane = prevLanes.length;
      prevLanes[lane] = commit.hash;
      prevColors[lane] = allocColor();
    }

    const colorIdx = prevColors[lane] ?? 0;

    // Identify any other lanes that also pointed to this commit (merge-in lines)
    const incomingLanes = [];
    for (let i = 0; i < prevLanes.length; i++) {
      if (prevLanes[i] === commit.hash) {
        incomingLanes.push({ col: i, colorIdx: prevColors[i] ?? colorIdx });
      }
    }

    // Build next row's lanes
    const nextLanes = [...prevLanes];
    const nextColors = [...prevColors];
    const outEdges = [];

    // Clear all lanes pointing to current commit
    for (const inc of incomingLanes) {
      nextLanes[inc.col] = null;
    }

    const parents = commit.parents || [];
    if (parents.length > 0) {
      const firstParent = parents[0];
      const existingFirst = nextLanes.indexOf(firstParent);
      if (existingFirst !== -1) {
        // First parent already exists in another lane; connect to it
        outEdges.push({ from: lane, to: existingFirst, colorIdx });
      } else {
        nextLanes[lane] = firstParent;
        nextColors[lane] = colorIdx;
        outEdges.push({ from: lane, to: lane, colorIdx });
      }

      for (let p = 1; p < parents.length; p++) {
        const parentHash = parents[p];
        let targetCol = nextLanes.indexOf(parentHash);
        let edgeColor;
        if (targetCol === -1) {
          targetCol = nextLanes.indexOf(null);
          if (targetCol === -1) targetCol = nextLanes.length;
          edgeColor = allocColor();
          nextLanes[targetCol] = parentHash;
          nextColors[targetCol] = edgeColor;
        } else {
          edgeColor = nextColors[targetCol] ?? allocColor();
        }
        outEdges.push({ from: lane, to: targetCol, colorIdx: edgeColor });
      }
    }

    // Pass-through lanes (unchanged from prev to next)
    const passLanes = [];
    for (let i = 0; i < prevLanes.length; i++) {
      if (prevLanes[i] && prevLanes[i] !== commit.hash && nextLanes[i] === prevLanes[i]) {
        passLanes.push({ col: i, colorIdx: prevColors[i] ?? 0 });
      }
    }

    // Trim trailing nulls
    while (nextLanes.length > 0 && nextLanes[nextLanes.length - 1] === null) {
      nextLanes.pop();
      nextColors.pop();
    }

    const rowWidth = Math.max(lane + 1, prevLanes.length, nextLanes.length, 1);
    if (rowWidth > maxLanes) maxLanes = rowWidth;

    lanes = nextLanes;
    laneColors = nextColors;

    return {
      ...commit,
      lane,
      colorIdx,
      isMerge: parents.length > 1,
      inEdges: incomingLanes
        .filter((inc) => inc.col !== lane)
        .map((inc) => ({ from: inc.col, to: lane, colorIdx: inc.colorIdx })),
      outEdges,
      passLanes,
    };
  });

  return { commits: enriched, maxLanes };
}

function parseDecorations(rawDeco, isRealRemoteRef = null) {
  if (!rawDeco) return [];
  const items = [];
  for (const part of rawDeco.split(',')) {
    const s = part.trim();
    if (!s) continue;
    if (s.startsWith('HEAD -> ')) {
      const target = s.slice('HEAD -> '.length).replace(/^refs\/heads\//, '');
      items.push({ type: 'head', label: `HEAD → ${target}`, isCurrent: true });
    } else if (s === 'HEAD') {
      items.push({ type: 'head', label: 'HEAD', isCurrent: true });
    } else if (s.startsWith('tag: ')) {
      const label = s.slice('tag: '.length).replace(/^refs\/tags\//, '');
      items.push({ type: 'tag', label, isCurrent: false });
    } else if (s.startsWith('refs/remotes/')) {
      const allowed = isRealRemoteRef ? isRealRemoteRef(s) : !isSyntheticRemoteRef(s);
      if (allowed) {
        const label = s.slice('refs/remotes/'.length);
        items.push({ type: 'remote', label, isCurrent: false });
      }
    } else if (s.startsWith('refs/heads/')) {
      items.push({ type: 'local', label: s.slice('refs/heads/'.length), isCurrent: false });
    } else if (s.startsWith('refs/')) {
      continue;
    } else {
      items.push({ type: 'local', label: s, isCurrent: false });
    }
  }
  return items;
}

/**
 * Fetch commit log and compute multi-lane graph layout.
 */
export async function getCommitGraph(
  repoRoot,
  { ref = 'ALL', search = '', limit = 80, skip = 0 } = {}
) {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) throw new Error('非 Git 仓库');
  const root = ctx.repoRoot;
  const remoteFilter = await getRemoteRefFilter(root);

  const safeLimit = Math.min(Math.max(Number(limit) || 80, 1), 300);
  const safeSkip = Math.max(Number(skip) || 0, 0);

  const args = ['log', '--topo-order', '--parents', '--decorate=full'];
  if (ref === 'ALL' || !ref) {
    const excludes = [
      'refs/stash',
      'refs/notes/*',
      'refs/merge-requests/*',
      'refs/pull/*',
      'refs/pull-requests/*',
      'refs/keep-around/*',
      'refs/remotes/*/merge-requests/[0-9]*',
      'refs/remotes/*/pull/[0-9]*',
      'refs/remotes/*/pull-requests/[0-9]*',
      'refs/remotes/*/mrs/[0-9]*',
      'refs/remotes/*/prs/[0-9]*',
      'refs/remotes/*/mr/[0-9]*/head',
      'refs/remotes/*/mr/[0-9]*/merge',
      'refs/remotes/*/pr/[0-9]*/head',
      'refs/remotes/*/pr/[0-9]*/merge',
      ...remoteFilter.excludedDsts,
    ];
    for (const syntheticNs of ['mrs', 'prs', 'merge-requests', 'pull', 'pull-requests']) {
      if (!remoteFilter.configuredRemotes.includes(syntheticNs)) {
        excludes.push(`refs/remotes/${syntheticNs}/*`);
      }
    }
    for (const pat of new Set(excludes)) {
      args.push(`--exclude=${pat}`);
    }
    args.push('--all');
  } else if (ref === 'CURRENT') {
    args.push('HEAD');
  } else {
    args.push(assertSafeRef(ref));
  }

  // Fetch +1 to determine hasMore
  args.push(`--skip=${safeSkip}`, `--max-count=${safeLimit + 1}`);
  args.push('--format=%x1e%H%x1f%h%x1f%P%x1f%an%x1f%ar%x1f%aI%x1f%D%x1f%s');

  let stdout = '';
  try {
    const res = await runGit(root, args);
    stdout = res.stdout;
  } catch (err) {
    // Unborn repository with zero commits
    if (/does not have any commits yet|bad default revision 'HEAD'/i.test(err.stderr || err.message)) {
      return { commits: [], maxLanes: 1, hasMore: false };
    }
    throw err;
  }

  let rawCommits = stdout
    .split('\x1e')
    .map((rec) => rec.trim())
    .filter(Boolean)
    .map((rec) => {
      const [hash, shortHash, parentsRaw, author, relDate, isoDate, decoRaw, ...subj] =
        rec.split('\x1f');
      return {
        hash,
        shortHash,
        parents: parentsRaw ? parentsRaw.split(' ').filter(Boolean) : [],
        author,
        relDate,
        isoDate,
        refs: parseDecorations(decoRaw, remoteFilter.isRealRemoteRef),
        subject: subj.join('\x1f'),
      };
    });

  const hasMore = rawCommits.length > safeLimit;
  if (hasMore) {
    rawCommits = rawCommits.slice(0, safeLimit);
  }

  const trimmedSearch = String(search || '').trim().toLowerCase();
  if (trimmedSearch) {
    rawCommits = rawCommits.filter(
      (c) =>
        c.subject.toLowerCase().includes(trimmedSearch) ||
        c.author.toLowerCase().includes(trimmedSearch) ||
        c.hash.toLowerCase().startsWith(trimmedSearch) ||
        c.refs.some((r) => r.label.toLowerCase().includes(trimmedSearch))
    );
  }

  const { commits, maxLanes } = computeGraphLayout(rawCommits);
  return { commits, maxLanes, hasMore };
}

/**
 * Get commit metadata and changed file list with +/- counts.
 */
export async function getCommitDetail(repoRoot, hash) {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) throw new Error('非 Git 仓库');
  const root = ctx.repoRoot;
  const safeHash = assertSafeCommitHash(hash);

  const [metaRes, statusRes, numstatRes] = await Promise.all([
    runGit(root, [
      'show',
      '--no-patch',
      '--format=%H%x1f%h%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%ar%x1f%s%x1f%b',
      safeHash,
    ]),
    runGit(root, [
      'diff-tree',
      '--no-commit-id',
      '--name-status',
      '-r',
      '-M',
      '--root',
      '-z',
      safeHash,
    ]),
    runGit(root, [
      'diff-tree',
      '--no-commit-id',
      '--numstat',
      '-r',
      '-M',
      '--root',
      '-z',
      safeHash,
    ]),
  ]);

  const [fullHash, shortHash, parentsRaw, author, email, isoDate, relDate, subject, ...bodyParts] =
    metaRes.stdout.split('\x1f');

  const statsMap = parseNumstatZ(numstatRes.stdout);
  const tokens = statusRes.stdout.split('\0').filter(Boolean);
  const files = [];

  for (let i = 0; i < tokens.length; i++) {
    const statusTok = tokens[i];
    const code = statusTok[0];
    if (code === 'R' || code === 'C') {
      const oldPath = tokens[i + 1] || '';
      const newPath = tokens[i + 2] || '';
      i += 2;
      const st = statsMap.get(newPath) || { additions: null, deletions: null, binary: false };
      files.push({ status: code, path: newPath, oldPath, ...st });
    } else {
      const path = tokens[i + 1] || '';
      i += 1;
      if (!path) continue;
      const st = statsMap.get(path) || { additions: null, deletions: null, binary: false };
      files.push({ status: code, path, ...st });
    }
  }

  return {
    hash: fullHash.trim(),
    shortHash,
    parents: parentsRaw ? parentsRaw.split(' ').filter(Boolean) : [],
    author,
    email,
    isoDate,
    relDate,
    subject,
    body: bodyParts.join('\x1f').trim(),
    files,
  };
}

/**
 * Get single-file unified diff for a specific commit.
 */
export async function getCommitFileDiff(repoRoot, hash, filePath) {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) throw new Error('非 Git 仓库');
  const root = ctx.repoRoot;
  const safeHash = assertSafeCommitHash(hash);
  const { relPath } = resolveInsideRepo(root, filePath);

  const { stdout } = await runGit(root, [
    'show',
    '--format=',
    '--patch',
    '-M',
    safeHash,
    '--',
    relPath,
  ]);
  return capDiffText(stdout);
}

/**
 * Get working tree changes grouped into conflicted, staged, unstaged, and untracked.
 */
export async function getWorkingChanges(repoRoot) {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) throw new Error('非 Git 仓库');
  const root = ctx.repoRoot;

  const [statusRes, unstagedStatRes, stagedStatRes] = await Promise.all([
    runGit(root, ['status', '--porcelain=v2', '--branch', '-z']),
    runGit(root, ['diff', '--numstat', '-z']),
    runGit(root, ['diff', '--cached', '--numstat', '-z']),
  ]);

  const parsed = parsePorcelainV2Status(statusRes.stdout);
  const unstagedMap = parseNumstatZ(unstagedStatRes.stdout);
  const stagedMap = parseNumstatZ(stagedStatRes.stdout);

  for (const item of parsed.unstaged) {
    const st = unstagedMap.get(item.path);
    if (st) Object.assign(item, st);
  }
  for (const item of parsed.staged) {
    const st = stagedMap.get(item.path);
    if (st) Object.assign(item, st);
  }

  return parsed;
}

/**
 * Get unified diff for a working tree file (`staged`, `unstaged`, `conflicted`, `untracked`).
 */
export async function getWorkingFileDiff(repoRoot, filePath, scope = 'unstaged') {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) throw new Error('非 Git 仓库');
  const root = ctx.repoRoot;
  const { fullPath, relPath } = resolveInsideRepo(root, filePath);

  if (scope === 'untracked') {
    if (!existsSync(fullPath)) {
      return { diff: '', truncated: false, binary: false, totalLines: 0 };
    }
    const buf = readFileSync(fullPath);
    const sample = buf.subarray(0, 4096);
    if (sample.includes(0)) {
      return { diff: `Binary file ${relPath} (untracked)`, truncated: false, binary: true, totalLines: 1 };
    }
    const text = buf.subarray(0, MAX_DIFF_BYTES).toString('utf8');
    const lines = text.split(/\r?\n/);
    const capped = lines.slice(0, MAX_DIFF_LINES);
    const header = [
      `diff --git a/${relPath} b/${relPath}`,
      'new file mode 100644',
      '--- /dev/null',
      `+++ b/${relPath}`,
      `@@ -0,0 +1,${capped.length} @@`,
    ];
    const body = capped.map((l) => `+${l}`);
    return {
      diff: [...header, ...body].join('\n'),
      truncated: buf.length > MAX_DIFF_BYTES || lines.length > MAX_DIFF_LINES,
      binary: false,
      totalLines: lines.length,
    };
  }

  const args = ['diff'];
  if (scope === 'staged') {
    args.push('--cached');
  }
  args.push('--', relPath);
  const { stdout } = await runGit(root, args);
  return capDiffText(stdout);
}

/**
 * List all Git worktrees attached to this repository.
 */
export async function getWorktrees(repoRoot) {
  const ctx = await resolveRepoContext(repoRoot);
  if (!ctx.isGitRepo) throw new Error('非 Git 仓库');
  const root = ctx.repoRoot;
  const { stdout } = await runGit(root, ['worktree', 'list', '--porcelain']);

  const blocks = stdout.trim().split(/\n\s*\n/).filter(Boolean);
  return blocks.map((block) => {
    const item = {
      path: '',
      head: '',
      shortHead: '',
      branch: '',
      detached: false,
      bare: false,
      locked: false,
      prunable: false,
      isCurrent: false,
    };
    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) {
        item.path = line.slice('worktree '.length).trim();
        try {
          item.isCurrent = realpathSync(item.path) === root;
        } catch {
          item.isCurrent = item.path === root;
        }
      } else if (line.startsWith('HEAD ')) {
        item.head = line.slice('HEAD '.length).trim();
        item.shortHead = item.head.slice(0, 7);
      } else if (line.startsWith('branch ')) {
        item.branch = line.slice('branch '.length).trim().replace(/^refs\/heads\//, '');
      } else if (line === 'detached') {
        item.detached = true;
      } else if (line === 'bare') {
        item.bare = true;
      } else if (line.startsWith('locked')) {
        item.locked = true;
      } else if (line.startsWith('prunable')) {
        item.prunable = true;
      }
    }
    return item;
  });
}

// ---------------------------------------------------------------------------
// Tiered Write Operations (Serialized per repo + .git/index.lock guard)
// ---------------------------------------------------------------------------

export async function stageFiles(repoRoot, paths) {
  return withRepoWriteLock(repoRoot, async (root) => {
    if (paths === 'ALL') {
      await runGit(root, ['add', '-A']);
    } else if (Array.isArray(paths) && paths.length > 0) {
      const safePaths = paths.map((p) => resolveInsideRepo(root, p).relPath);
      await runGit(root, ['add', '--', ...safePaths]);
    } else {
      throw new Error('未指定要暂存的文件');
    }
    return getRepoSummary(root);
  });
}

async function hasHeadCommit(root) {
  try {
    await runGit(root, ['rev-parse', '--verify', 'HEAD']);
    return true;
  } catch {
    return false;
  }
}

export async function unstageFiles(repoRoot, paths) {
  return withRepoWriteLock(repoRoot, async (root) => {
    const hasHead = await hasHeadCommit(root);
    if (paths === 'ALL') {
      if (hasHead) {
        await runGit(root, ['restore', '--staged', '.']);
      } else {
        await runGit(root, ['rm', '--cached', '-r', '--', '.']).catch(() => {});
      }
    } else if (Array.isArray(paths) && paths.length > 0) {
      const safePaths = paths.map((p) => resolveInsideRepo(root, p).relPath);
      if (hasHead) {
        await runGit(root, ['restore', '--staged', '--', ...safePaths]);
      } else {
        await runGit(root, ['rm', '--cached', '--', ...safePaths]);
      }
    } else {
      throw new Error('未指定要取消暂存的文件');
    }
    return getRepoSummary(root);
  });
}

export async function commitChanges(repoRoot, message, { pushAfter = false } = {}) {
  const msg = String(message || '').trim();
  if (!msg) throw new Error('请输入 Commit 提交信息');

  const summary = await withRepoWriteLock(repoRoot, async (root) => {
    await runGit(root, ['commit', '-m', msg]);
    return getRepoSummary(root);
  });

  if (pushAfter) {
    return pushRepo(repoRoot);
  }
  return { ok: true, summary };
}

export async function fetchRepo(repoRoot) {
  return withRepoWriteLock(repoRoot, async (root) => {
    const { stdout, stderr } = await runGit(root, ['fetch', '--prune'], { timeout: 30000 });
    return {
      ok: true,
      output: (stdout || stderr || 'Fetch 完成').trim(),
      summary: await getRepoSummary(root),
    };
  });
}

async function getConflictFiles(root) {
  const changes = await getWorkingChanges(root);
  return changes.conflicted.map((c) => c.path);
}

export async function pullRepo(repoRoot, { rebase = false } = {}) {
  return withRepoWriteLock(repoRoot, async (root) => {
    const args = rebase ? ['pull', '--rebase'] : ['pull'];
    try {
      const { stdout, stderr } = await runGit(root, args, { timeout: 30000 });
      return {
        ok: true,
        output: (stdout || stderr || 'Pull 完成').trim(),
        summary: await getRepoSummary(root),
      };
    } catch (err) {
      const conflicts = await getConflictFiles(root).catch(() => []);
      if (conflicts.length > 0) {
        return {
          ok: false,
          conflicted: true,
          conflicts,
          error: `Pull 产生 ${conflicts.length} 个合并冲突，请先解决冲突`,
          summary: await getRepoSummary(root),
        };
      }
      throw new Error(err.stderr?.trim() || err.message);
    }
  });
}

export async function pushRepo(repoRoot) {
  return withRepoWriteLock(repoRoot, async (root) => {
    let hasUpstream = true;
    try {
      await runGit(root, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
    } catch {
      hasUpstream = false;
    }

    let res;
    if (hasUpstream) {
      res = await runGit(root, ['push'], { timeout: 30000 });
    } else {
      const { stdout: branchOut } = await runGit(root, ['branch', '--show-current']);
      const branch = branchOut.trim();
      if (!branch) {
        throw new Error('当前处于 Detached HEAD 状态，无法自动推送');
      }
      const { stdout: remotesOut } = await runGit(root, ['remote']);
      const remotes = remotesOut.split('\n').map((r) => r.trim()).filter(Boolean);
      const remote = remotes.includes('origin') ? 'origin' : remotes[0];
      if (!remote) {
        throw new Error('当前仓库未配置远端 (remote)');
      }
      res = await runGit(root, ['push', '-u', remote, branch], { timeout: 30000 });
    }

    return {
      ok: true,
      output: (res.stdout || res.stderr || 'Push 完成').trim(),
      summary: await getRepoSummary(root),
    };
  });
}

export async function switchBranch(repoRoot, branch) {
  const safe = assertSafeRef(branch);
  return withRepoWriteLock(repoRoot, async (root) => {
    const localCheck = await runGit(root, ['show-ref', '--verify', `refs/heads/${safe}`]).then(
      () => true,
      () => false
    );
    if (localCheck) {
      await runGit(root, ['switch', safe]);
    } else {
      const remoteCheck = await runGit(root, ['show-ref', '--verify', `refs/remotes/${safe}`]).then(
        () => true,
        () => false
      );
      if (remoteCheck) {
        const shortName = safe.replace(/^[^/]+\//, '');
        const hasShortLocal = await runGit(root, ['show-ref', '--verify', `refs/heads/${shortName}`]).then(
          () => true,
          () => false
        );
        if (hasShortLocal) {
          await runGit(root, ['switch', shortName]);
        } else {
          await runGit(root, ['switch', '--track', safe]);
        }
      } else {
        await runGit(root, ['switch', '--track', safe]);
      }
    }
    return { ok: true, summary: await getRepoSummary(root) };
  });
}

export async function createBranch(repoRoot, name, startPoint = '') {
  const safeName = assertSafeRef(name);
  await runGit(repoRoot, ['check-ref-format', '--branch', safeName]);
  return withRepoWriteLock(repoRoot, async (root) => {
    const args = ['switch', '-c', safeName];
    if (startPoint && startPoint.trim()) {
      args.push(assertSafeRef(startPoint));
    }
    await runGit(root, args);
    return { ok: true, summary: await getRepoSummary(root) };
  });
}

function classifyBranchDeleteError(msg) {
  if (/not fully merged/i.test(msg)) return 'unmerged';
  if (/used by worktree|checked out at/i.test(msg)) return 'worktree';
  if (/not found/i.test(msg)) return 'not_found';
  return 'other';
}

export async function deleteBranch(repoRoot, branch, { force = false } = {}) {
  const safe = assertSafeRef(branch);
  return withRepoWriteLock(repoRoot, async (root) => {
    await runGit(root, ['branch', force ? '-D' : '-d', '--', safe]);
    return { ok: true, force: Boolean(force), summary: await getRepoSummary(root) };
  });
}

export async function deleteBranches(repoRoot, branches, { force = false } = {}) {
  if (!Array.isArray(branches) || branches.length === 0) {
    throw new Error('请至少选择一个要删除的本地分支');
  }
  const uniqueBranches = [];
  const seen = new Set();
  for (const raw of branches) {
    const safe = assertSafeRef(raw);
    if (!seen.has(safe)) {
      seen.add(safe);
      uniqueBranches.push(safe);
    }
  }

  return withRepoWriteLock(repoRoot, async (root) => {
    const beforeBranches = await getBranches(root);
    const localMap = new Map((beforeBranches.local || []).map((b) => [b.name, b]));

    const deleted = [];
    const failed = [];
    const flag = force ? '-D' : '-d';

    for (const branch of uniqueBranches) {
      const info = localMap.get(branch);
      if (!info) {
        failed.push({ branch, reason: 'not_found', error: `本地分支 ${branch} 不存在` });
        continue;
      }
      if (info.current) {
        failed.push({ branch, reason: 'current', error: '无法删除当前所在分支' });
        continue;
      }
      if (info.inOtherWorktree) {
        failed.push({ branch, reason: 'worktree', error: '该分支已在其他 Worktree 中检出，无法删除' });
        continue;
      }
      try {
        await runGit(root, ['branch', flag, '--', branch]);
        deleted.push(branch);
      } catch (err) {
        const msg = String(err?.stderr?.trim() || err?.message || err || '删除失败');
        failed.push({
          branch,
          reason: classifyBranchDeleteError(msg),
          error: msg,
        });
      }
    }

    const [summary, updatedBranches] = await Promise.all([getRepoSummary(root), getBranches(root)]);
    return {
      ok: true,
      force: Boolean(force),
      deleted,
      failed,
      summary,
      branches: updatedBranches,
    };
  });
}

export async function mergeBranch(repoRoot, branch) {
  const safe = assertSafeRef(branch);
  return withRepoWriteLock(repoRoot, async (root) => {
    try {
      const { stdout } = await runGit(root, ['merge', '--', safe]);
      return { ok: true, output: stdout.trim(), summary: await getRepoSummary(root) };
    } catch (err) {
      const conflicts = await getConflictFiles(root).catch(() => []);
      if (conflicts.length > 0) {
        return {
          ok: false,
          conflicted: true,
          conflicts,
          error: `合并 ${safe} 时产生 ${conflicts.length} 个冲突`,
          summary: await getRepoSummary(root),
        };
      }
      throw new Error(err.stderr?.trim() || err.message);
    }
  });
}

export async function cherryPickCommit(repoRoot, hash) {
  const safeHash = assertSafeCommitHash(hash);
  return withRepoWriteLock(repoRoot, async (root) => {
    try {
      const { stdout } = await runGit(root, ['cherry-pick', safeHash]);
      return { ok: true, output: stdout.trim(), summary: await getRepoSummary(root) };
    } catch (err) {
      const conflicts = await getConflictFiles(root).catch(() => []);
      if (conflicts.length > 0) {
        return {
          ok: false,
          conflicted: true,
          conflicts,
          error: `Cherry-pick ${safeHash.slice(0, 7)} 产生 ${conflicts.length} 个冲突`,
          summary: await getRepoSummary(root),
        };
      }
      throw new Error(err.stderr?.trim() || err.message);
    }
  });
}

export async function stashAction(repoRoot, { action, message = '' } = {}) {
  return withRepoWriteLock(repoRoot, async (root) => {
    if (action === 'push') {
      const args = ['stash', 'push', '-u'];
      if (message && message.trim()) {
        args.push('-m', message.trim());
      }
      const { stdout } = await runGit(root, args);
      return { ok: true, output: stdout.trim(), summary: await getRepoSummary(root) };
    }
    if (action === 'pop') {
      const { stdout } = await runGit(root, ['stash', 'pop']);
      return { ok: true, output: stdout.trim(), summary: await getRepoSummary(root) };
    }
    throw new Error(`不支持的 Stash 操作: ${action}`);
  });
}

async function moveUntrackedToTrash(fullPath) {
  const testTrash = process.env.GIT_TREE_TRASH_DIR;
  if (testTrash) {
    mkdirSync(testTrash, { recursive: true });
    const dest = join(testTrash, `${Date.now()}-${basename(fullPath)}`);
    renameSync(fullPath, dest);
    return dest;
  }
  if (process.platform === 'darwin') {
    if (existsSync('/usr/bin/trash')) {
      await execFileAsync('/usr/bin/trash', [fullPath]);
    } else {
      await execFileAsync('/usr/bin/osascript', [
        '-e',
        'on run argv',
        '-e',
        'tell application "Finder" to delete POSIX file (item 1 of argv)',
        '-e',
        'end run',
        fullPath,
      ]);
    }
    return 'macOS Trash';
  }
  throw new Error('非 macOS 环境暂不支持自动移入废纸篓，请手动清理未跟踪文件');
}

export async function discardWorkingFile(repoRoot, filePath, scope = 'unstaged') {
  return withRepoWriteLock(repoRoot, async (root) => {
    const { fullPath, relPath } = resolveInsideRepo(root, filePath);
    if (scope === 'untracked') {
      if (existsSync(fullPath)) {
        await moveUntrackedToTrash(fullPath);
      }
    } else if (scope === 'staged') {
      const hasHead = await hasHeadCommit(root);
      if (hasHead) {
        await runGit(root, ['restore', '--staged', '--worktree', '--', relPath]);
      } else {
        await runGit(root, ['rm', '--cached', '-f', '--', relPath]);
      }
    } else {
      await runGit(root, ['restore', '--', relPath]);
    }
    return { ok: true, summary: await getRepoSummary(root) };
  });
}

export async function undoLastCommitSoft(repoRoot) {
  return withRepoWriteLock(repoRoot, async (root) => {
    try {
      await runGit(root, ['rev-parse', '--verify', 'HEAD~1']);
    } catch {
      throw new Error('当前已是初始提交，无法继续软回退 HEAD~1');
    }
    await runGit(root, ['reset', '--soft', 'HEAD~1']);
    return { ok: true, summary: await getRepoSummary(root) };
  });
}

/**
 * Browse subdirectories for local repository selection.
 * Falls back to filesystem root when the requested directory does not exist.
 */
export function browseDirectory(inputPath = '', { showHidden = false } = {}) {
  const rootPath = parse(process.cwd()).root || '/';
  const homePath = homedir();
  const requestedPath = String(inputPath || '').trim();
  const resolved = requestedPath ? toLocalPath(requestedPath) : null;

  let currentPath = rootPath;
  let fellBackToRoot = false;

  if (resolved) {
    try {
      if (existsSync(resolved) && statSync(resolved).isDirectory()) {
        currentPath = resolved;
      } else {
        fellBackToRoot = true;
      }
    } catch {
      fellBackToRoot = true;
    }
  }

  const parentCandidate = dirname(currentPath);
  const parentPath = parentCandidate !== currentPath ? parentCandidate : null;

  let isGitRepo = false;
  try {
    isGitRepo = existsSync(join(currentPath, '.git'));
  } catch {}

  const entries = [];
  let permissionError = null;

  try {
    const dirEntries = readdirSync(currentPath, { withFileTypes: true });
    for (const ent of dirEntries) {
      if (ent.name === '.git') continue;
      const isHidden = ent.name.startsWith('.');
      if (isHidden && !showHidden) continue;

      const fullPath = join(currentPath, ent.name);
      let isDir = ent.isDirectory();
      if (!isDir && ent.isSymbolicLink()) {
        try {
          isDir = statSync(fullPath).isDirectory();
        } catch {
          isDir = false;
        }
      }
      if (!isDir) continue;

      let childIsGitRepo = false;
      try {
        childIsGitRepo = existsSync(join(fullPath, '.git'));
      } catch {}

      entries.push({
        name: ent.name,
        path: fullPath,
        isGitRepo: childIsGitRepo,
        isHidden,
      });
    }
    entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  } catch (err) {
    permissionError = String(err?.message || '无权限读取该目录');
  }

  return {
    currentPath,
    parentPath,
    rootPath,
    homePath,
    isGitRepo,
    fellBackToRoot,
    requestedPath,
    entries,
    permissionError,
  };
}
