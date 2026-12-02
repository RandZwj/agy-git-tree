import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Response, SidecarApp } from 'sidecar_sdk';
import {
  browseDirectory,
  cherryPickCommit,
  commitChanges,
  createBranch,
  deleteBranch,
  deleteBranches,
  discardWorkingFile,
  discoverRepos,
  fetchRepo,
  getBranches,
  getCommitDetail,
  getCommitFileDiff,
  getCommitGraph,
  getRepoSummary,
  getWorkingChanges,
  getWorkingFileDiff,
  getWorktrees,
  mergeBranch,
  pullRepo,
  pushRepo,
  stageFiles,
  stashAction,
  switchBranch,
  undoLastCommitSoft,
  unstageFiles,
} from './git-service.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const app = new SidecarApp();

const readLocal = (name) => readFileSync(join(HERE, name), 'utf8');
const noCacheResponse = (content, contentType) =>
  new Response(content, {
    contentType,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });

function copyTextMac(text) {
  return new Promise((resolve, reject) => {
    const child = spawn('/usr/bin/pbcopy', [], { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `pbcopy exited with code ${code}`));
    });
    child.stdin.end(String(text), 'utf8');
  });
}

function wrapApi(handler) {
  return async (data) => {
    try {
      const result = await handler(data || {});
      if (result && typeof result === 'object' && 'ok' in result) {
        return result;
      }
      return { ok: true, ...result };
    } catch (err) {
      return {
        ok: false,
        error: String(err?.stderr?.trim() || err?.message || err || '未知错误'),
      };
    }
  };
}

// ---------------------------------------------------------------------------
// Static Pages & Assets
// ---------------------------------------------------------------------------
app.page('/', () => noCacheResponse(readLocal('index.html'), 'text/html'));
app.page('/app.js', () => noCacheResponse(readLocal('app.js'), 'application/javascript'));
app.api('/styles.css', () => noCacheResponse(readLocal('styles.css'), 'text/css'), 'GET');

// ---------------------------------------------------------------------------
// Multi-Repo Discovery & Read APIs
// ---------------------------------------------------------------------------
app.api(
  '/api/repos',
  wrapApi(async (data) => {
    const workspaceRoots = Array.isArray(data.workspaceUris) ? data.workspaceUris : [];
    const extraRoots = Array.isArray(data.extraRoots) ? data.extraRoots : [];
    const repos = await discoverRepos(workspaceRoots, extraRoots);
    return { repos };
  })
);

app.api(
  '/api/browse-dirs',
  wrapApi(async (data) => {
    return browseDirectory(data.path, { showHidden: Boolean(data.showHidden) });
  })
);

app.api(
  '/api/summary',
  wrapApi(async (data) => {
    const summary = await getRepoSummary(data.repoRoot);
    const branches = await getBranches(summary.repoRoot);
    return { summary, branches };
  })
);

app.api(
  '/api/graph',
  wrapApi(async (data) => {
    const graph = await getCommitGraph(data.repoRoot, {
      ref: data.ref || 'ALL',
      search: data.search || '',
      limit: data.limit || 80,
      skip: data.skip || 0,
    });
    return graph;
  })
);

app.api(
  '/api/commit-detail',
  wrapApi(async (data) => {
    const detail = await getCommitDetail(data.repoRoot, data.hash);
    return { detail };
  })
);

app.api(
  '/api/commit-diff',
  wrapApi(async (data) => {
    const diffRes = await getCommitFileDiff(data.repoRoot, data.hash, data.filePath);
    return diffRes;
  })
);

app.api(
  '/api/changes',
  wrapApi(async (data) => {
    const changes = await getWorkingChanges(data.repoRoot);
    return { changes };
  })
);

app.api(
  '/api/working-diff',
  wrapApi(async (data) => {
    const diffRes = await getWorkingFileDiff(data.repoRoot, data.filePath, data.scope);
    return diffRes;
  })
);

app.api(
  '/api/worktrees',
  wrapApi(async (data) => {
    const [worktrees, branches] = await Promise.all([
      getWorktrees(data.repoRoot),
      getBranches(data.repoRoot),
    ]);
    return { worktrees, branches };
  })
);

app.api(
  '/api/copy',
  wrapApi(async (data) => {
    if (!data.text) throw new Error('复制内容为空');
    if (process.platform === 'darwin') {
      await copyTextMac(data.text);
    }
    return { copied: true };
  })
);

// ---------------------------------------------------------------------------
// Tiered Write APIs
// ---------------------------------------------------------------------------
app.api(
  '/api/stage',
  wrapApi(async (data) => ({
    summary: await stageFiles(data.repoRoot, data.paths),
  }))
);

app.api(
  '/api/unstage',
  wrapApi(async (data) => ({
    summary: await unstageFiles(data.repoRoot, data.paths),
  }))
);

app.api(
  '/api/commit',
  wrapApi(async (data) => commitChanges(data.repoRoot, data.message, { pushAfter: Boolean(data.pushAfter) }))
);

app.api(
  '/api/fetch',
  wrapApi(async (data) => fetchRepo(data.repoRoot))
);

app.api(
  '/api/fetch-all',
  wrapApi(async (data) => {
    const roots = Array.isArray(data.repoRoots) ? data.repoRoots : [];
    const results = await Promise.all(
      roots.map(async (r) => {
        try {
          const res = await fetchRepo(r);
          return { repoRoot: r, ok: true, summary: res.summary };
        } catch (err) {
          return { repoRoot: r, ok: false, error: String(err?.message || err) };
        }
      })
    );
    return { results };
  })
);

app.api(
  '/api/pull',
  wrapApi(async (data) => pullRepo(data.repoRoot, { rebase: Boolean(data.rebase) }))
);

app.api(
  '/api/push',
  wrapApi(async (data) => pushRepo(data.repoRoot))
);

app.api(
  '/api/switch-branch',
  wrapApi(async (data) => switchBranch(data.repoRoot, data.branch))
);

app.api(
  '/api/create-branch',
  wrapApi(async (data) => createBranch(data.repoRoot, data.name, data.startPoint || ''))
);

app.api(
  '/api/delete-branch',
  wrapApi(async (data) => deleteBranch(data.repoRoot, data.branch, { force: Boolean(data.force) }))
);

app.api(
  '/api/delete-branches',
  wrapApi(async (data) => deleteBranches(data.repoRoot, data.branches, { force: Boolean(data.force) }))
);

app.api(
  '/api/merge',
  wrapApi(async (data) => mergeBranch(data.repoRoot, data.branch))
);

app.api(
  '/api/cherry-pick',
  wrapApi(async (data) => cherryPickCommit(data.repoRoot, data.hash))
);

app.api(
  '/api/stash',
  wrapApi(async (data) => stashAction(data.repoRoot, { action: data.action, message: data.message }))
);

app.api(
  '/api/discard',
  wrapApi(async (data) => discardWorkingFile(data.repoRoot, data.filePath, data.scope))
);

app.api(
  '/api/undo-last-commit',
  wrapApi(async (data) => undoLastCommitSoft(data.repoRoot))
);

await app.run();
