import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  browseDirectory,
  cherryPickCommit,
  commitChanges,
  computeGraphLayout,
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
  resolveRepoContext,
  stageFiles,
  stashAction,
  switchBranch,
  undoLastCommitSoft,
  unstageFiles,
} from '../sidecars/panel/git-service.mjs';

function git(cwd, args) {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test User',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test User',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  }).trim();
}

describe('git-tree git-service test suite', () => {
  let baseTmp;
  let bareRemote;
  let workspaceDir;
  let repoA;
  let repoB;
  let worktreeDir;
  let trashDir;
  let mergeCommitHash;
  let cherrySourceHash;

  before(() => {
    baseTmp = mkdtempSync(join(tmpdir(), 'git-tree-test-'));
    bareRemote = join(baseTmp, 'remote.git');
    workspaceDir = join(baseTmp, 'workspace');
    repoA = join(workspaceDir, 'service-java');
    repoB = join(workspaceDir, 'scripts-py');
    worktreeDir = join(baseTmp, 'wt-hotfix');
    trashDir = join(baseTmp, 'trash');
    process.env.GIT_TREE_TRASH_DIR = trashDir;

    mkdirSync(bareRemote, { recursive: true });
    mkdirSync(repoA, { recursive: true });
    mkdirSync(repoB, { recursive: true });
    mkdirSync(join(workspaceDir, 'docs-plain'), { recursive: true });
    mkdirSync(join(workspaceDir, 'node_modules', 'fake-pkg'), { recursive: true });

    // Initialize bare remote
    git(bareRemote, ['init', '--bare', '--initial-branch=main']);

    // Repo A: clone-like setup with main + feature branch + merge + tag + worktree
    git(repoA, ['init', '--initial-branch=main']);
    git(repoA, ['remote', 'add', 'origin', bareRemote]);
    writeFileSync(join(repoA, 'README.md'), '# Java Service\nline2\n', 'utf8');
    git(repoA, ['add', 'README.md']);
    git(repoA, ['commit', '-m', 'chore: initial commit']);
    git(repoA, ['push', '-u', 'origin', 'main']);
    git(repoA, ['tag', 'v0.1.0']);

    // Feature branch + merge commit
    git(repoA, ['switch', '-c', 'feat/order']);
    writeFileSync(join(repoA, '中文 目录 文件.txt'), 'hello\nworld\n', 'utf8');
    git(repoA, ['add', '.']);
    git(repoA, ['commit', '-m', 'feat: add order file']);
    cherrySourceHash = git(repoA, ['rev-parse', 'HEAD']);

    git(repoA, ['switch', 'main']);
    writeFileSync(join(repoA, 'App.java'), 'class App {}\n', 'utf8');
    git(repoA, ['add', 'App.java']);
    git(repoA, ['commit', '-m', 'feat: add App.java']);
    git(repoA, ['merge', '--no-ff', 'feat/order', '-m', 'merge: feat/order into main']);
    mergeCommitHash = git(repoA, ['rev-parse', 'HEAD']);
    git(repoA, ['push', 'origin', 'main']);

    // Add a worktree
    git(repoA, ['worktree', 'add', '-b', 'hotfix/v1', worktreeDir, 'main']);

    // Repo B: sibling repo (with a second clone for pull/fetch testing)
    git(repoB, ['init', '--initial-branch=main']);
    git(repoB, ['remote', 'add', 'origin', bareRemote]);
    git(repoB, ['fetch', 'origin']);
    git(repoB, ['reset', '--hard', 'origin/main']);
    git(repoB, ['branch', '--set-upstream-to=origin/main', 'main']);
  });

  after(() => {
    delete process.env.GIT_TREE_TRASH_DIR;
    rmSync(baseTmp, { recursive: true, force: true });
  });

  it('discovers multiple repos in parent workspace and ignores non-git/ignored dirs', async () => {
    const repos = await discoverRepos([workspaceDir, `file://${worktreeDir}`]);
    const names = repos.map((r) => r.name);
    assert.ok(names.includes('service-java'));
    assert.ok(names.includes('scripts-py'));
    assert.ok(repos.some((r) => r.isWorktree));
    assert.equal(repos.length, 3);
  });

  it('handles non-git directory gracefully', async () => {
    const ctx = await resolveRepoContext(join(workspaceDir, 'docs-plain'));
    assert.equal(ctx.isGitRepo, false);
  });

  it('computes multi-lane graph layout with merges, tags, search, and pagination', async () => {
    const graph = await getCommitGraph(repoA, { ref: 'ALL', limit: 2, skip: 0 });
    assert.equal(graph.commits.length, 2);
    assert.equal(graph.hasMore, true);
    assert.ok(graph.maxLanes >= 1);

    const fullGraph = await getCommitGraph(repoA, { ref: 'ALL', limit: 50 });
    const mergeNode = fullGraph.commits.find((c) => c.hash === mergeCommitHash);
    assert.ok(mergeNode);
    assert.equal(mergeNode.isMerge, true);
    assert.ok(mergeNode.outEdges.length >= 2);

    const filtered = await getCommitGraph(repoA, { ref: 'ALL', search: 'order' });
    assert.ok(filtered.commits.some((c) => c.subject.includes('order')));

    // Direct computeGraphLayout unit check
    const synthetic = computeGraphLayout([
      { hash: 'm1', parents: ['p1', 'p2'] },
      { hash: 'p2', parents: ['p1'] },
      { hash: 'p1', parents: [] },
    ]);
    assert.equal(synthetic.commits[0].isMerge, true);
    assert.equal(synthetic.maxLanes, 2);
  });

  it('reads commit detail and file diff including Chinese/spaced names and >1200-line truncation', async () => {
    const detail = await getCommitDetail(repoA, cherrySourceHash);
    assert.equal(detail.files.length, 1);
    assert.equal(detail.files[0].path, '中文 目录 文件.txt');

    const diff = await getCommitFileDiff(repoA, cherrySourceHash, '中文 目录 文件.txt');
    assert.equal(diff.binary, false);
    assert.ok(diff.diff.includes('+hello'));

    // Large untracked file truncation & binary detection
    const bigLines = Array.from({ length: 1350 }, (_, i) => `line ${i}`).join('\n');
    writeFileSync(join(repoA, 'big.txt'), bigLines, 'utf8');
    writeFileSync(join(repoA, 'bin.dat'), Buffer.from([0x00, 0x01, 0x02, 0x03]));

    const bigDiff = await getWorkingFileDiff(repoA, 'big.txt', 'untracked');
    assert.equal(bigDiff.truncated, true);

    const binDiff = await getWorkingFileDiff(repoA, 'bin.dat', 'untracked');
    assert.equal(binDiff.binary, true);

    rmSync(join(repoA, 'big.txt'));
    rmSync(join(repoA, 'bin.dat'));
  });

  it('lists worktrees and branches accurately', async () => {
    const wts = await getWorktrees(worktreeDir);
    assert.equal(wts.length, 2);
    assert.ok(wts.some((w) => w.isCurrent && w.branch === 'hotfix/v1'));
    const branches = await getBranches(repoA);
    assert.equal(branches.current, 'main');
    assert.ok(branches.local.some((b) => b.name === 'feat/order'));
  });

  it('filters out synthetic MR/PR remote refs while keeping real remote branches', async () => {
    const mrRepo = join(baseTmp, 'mr-filter-repo');
    mkdirSync(mrRepo, { recursive: true });
    git(mrRepo, ['init', '--initial-branch=main']);
    git(mrRepo, ['remote', 'add', 'origin', bareRemote]);
    git(mrRepo, ['fetch', 'origin']);
    git(mrRepo, ['reset', '--hard', 'origin/main']);

    // Configure non-branch fetch refspecs (GitLab MRs -> mrs/* & origin/custom-mr/*)
    git(mrRepo, ['config', '--add', 'remote.origin.fetch', '+refs/merge-requests/*:refs/remotes/mrs/*']);
    git(mrRepo, [
      'config',
      '--add',
      'remote.origin.fetch',
      '+refs/merge-requests/*/head:refs/remotes/origin/custom-mr/*',
    ]);

    const mainHash = git(mrRepo, ['rev-parse', 'HEAD']);
    // Create an MR-only commit reachable only from refs/remotes/mrs/9999/merge
    const mrTree = git(mrRepo, ['rev-parse', 'HEAD^{tree}']);
    const mrOnlyHash = git(mrRepo, [
      'commit-tree',
      mrTree,
      '-p',
      mainHash,
      '-m',
      'synthetic MR preview merge commit',
    ]);

    // Real remote branches (including one whose name starts with mrs/ non-numeric)
    git(mrRepo, ['update-ref', 'refs/remotes/origin/release/v1.3.7', mainHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/origin/mrs/fix-bug', mainHash]);
    git(mrRepo, ['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main']);

    // Synthetic MR / PR refs across common GitLab / GitHub / custom-refspec layouts
    git(mrRepo, ['update-ref', 'refs/remotes/mrs/3219/head', mainHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/mrs/3219/merge', mainHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/mrs/9999/merge', mrOnlyHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/origin/merge-requests/3219/head', mainHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/origin/mrs/3219/merge', mainHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/origin/pull/42/head', mainHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/origin/pr/42/merge', mainHash]);
    git(mrRepo, ['update-ref', 'refs/remotes/origin/custom-mr/88', mainHash]);
    git(mrRepo, ['update-ref', 'refs/merge-requests/3219/head', mainHash]);

    const branches = await getBranches(mrRepo);
    const remoteNames = branches.remote.map((b) => b.name);
    assert.ok(remoteNames.includes('origin/main'));
    assert.ok(remoteNames.includes('origin/release/v1.3.7'));
    assert.ok(remoteNames.includes('origin/mrs/fix-bug'));
    assert.equal(remoteNames.includes('origin/HEAD'), false);
    assert.equal(remoteNames.some((n) => n.startsWith('mrs/')), false);
    assert.equal(remoteNames.some((n) => n.includes('3219')), false);
    assert.equal(remoteNames.some((n) => n.includes('pull/42')), false);
    assert.equal(remoteNames.some((n) => n.includes('pr/42')), false);
    assert.equal(remoteNames.some((n) => n.includes('custom-mr/')), false);

    // Commit graph should exclude MR-only commits and MR/PR ref pills
    const graph = await getCommitGraph(mrRepo, { ref: 'ALL', limit: 50 });
    assert.equal(graph.commits.some((c) => c.hash === mrOnlyHash), false);
    const mainCommit = graph.commits.find((c) => c.hash === mainHash);
    assert.ok(mainCommit);
    const decoLabels = mainCommit.refs.map((r) => r.label);
    assert.ok(decoLabels.includes('origin/main'));
    assert.ok(decoLabels.includes('origin/release/v1.3.7'));
    assert.equal(decoLabels.some((l) => l.includes('3219') || l.includes('42') || l.includes('custom-mr')), false);
  });

  it('executes Tier 1-3 write operations end-to-end safely', async () => {
    // Stage, unstage, stage again, commit & push from repoA
    writeFileSync(join(repoA, '中文 目录 文件.txt'), 'hello\nworld\nline3\n', 'utf8');
    writeFileSync(join(repoA, 'temp-untracked.txt'), 'scratch\n', 'utf8');

    let changes = await getWorkingChanges(repoA);
    assert.equal(changes.unstaged.length, 1);
    assert.equal(changes.untracked.length, 1);

    await stageFiles(repoA, ['中文 目录 文件.txt']);
    changes = await getWorkingChanges(repoA);
    assert.equal(changes.staged.length, 1);

    await unstageFiles(repoA, ['中文 目录 文件.txt']);
    changes = await getWorkingChanges(repoA);
    assert.equal(changes.staged.length, 0);
    assert.equal(changes.unstaged.length, 1);

    // Discard untracked -> moves to trashDir
    await discardWorkingFile(repoA, 'temp-untracked.txt', 'untracked');
    assert.equal(existsSync(join(repoA, 'temp-untracked.txt')), false);
    assert.ok(readdirSync(trashDir).length >= 1);

    // Stage & commit & push
    await stageFiles(repoA, 'ALL');
    const commitRes = await commitChanges(repoA, 'feat: update chinese file', { pushAfter: true });
    assert.equal(commitRes.ok, true);

    // Repo B fetches & pulls
    const fetchRes = await fetchRepo(repoB);
    assert.equal(fetchRes.ok, true);
    const pullRes = await pullRepo(repoB);
    assert.equal(pullRes.ok, true);
    assert.equal((await getRepoSummary(repoB)).head, (await getRepoSummary(repoA)).head);

    // Soft undo HEAD~1 on repoB -> preserves staged changes
    const undoRes = await undoLastCommitSoft(repoB);
    assert.equal(undoRes.ok, true);
    const afterUndo = await getWorkingChanges(repoB);
    assert.equal(afterUndo.staged.length, 1);
    await discardWorkingFile(repoB, '中文 目录 文件.txt', 'staged');

    // Stash push & pop
    writeFileSync(join(repoB, 'stash-me.txt'), 'stashed\n', 'utf8');
    await stashAction(repoB, { action: 'push', message: 'wip' });
    assert.equal((await getWorkingChanges(repoB)).untracked.length, 0);
    await stashAction(repoB, { action: 'pop' });
    assert.equal((await getWorkingChanges(repoB)).untracked.length, 1);
    rmSync(join(repoB, 'stash-me.txt'));

    // Create source branch with unique commits, then cherry-pick only the first one so feat/cp-source stays unmerged
    await createBranch(repoB, 'feat/cp-source');
    writeFileSync(join(repoB, 'cherry.txt'), 'cherry-picked\n', 'utf8');
    await stageFiles(repoB, ['cherry.txt']);
    await commitChanges(repoB, 'feat: cherry source');
    const cpHash = git(repoB, ['rev-parse', 'HEAD']);
    writeFileSync(join(repoB, 'cherry-extra.txt'), 'unmerged extra\n', 'utf8');
    await stageFiles(repoB, ['cherry-extra.txt']);
    await commitChanges(repoB, 'feat: extra unmerged commit');
    await switchBranch(repoB, 'main');

    await createBranch(repoB, 'feat/cp-test');
    const cpRes = await cherryPickCommit(repoB, cpHash);
    assert.equal(cpRes.ok, true);
    assert.equal(existsSync(join(repoB, 'cherry.txt')), true);
    await switchBranch(repoB, 'main');
    const mergeRes = await mergeBranch(repoB, 'feat/cp-test');
    assert.equal(mergeRes.ok, true);
    const delRes = await deleteBranch(repoB, 'feat/cp-test');
    assert.equal(delRes.ok, true);
    await assert.rejects(() => deleteBranch(repoB, 'feat/cp-source'), /not fully merged/);
  });

  it('reports merged/worktree/gone metadata and supports safe & force batch branch deletion', async () => {
    // Prepare branches in repoA:
    // - batch/merged-1, batch/merged-2: merged into main
    // - batch/unmerged-1, batch/unmerged-2: unmerged commits
    // - batch/gone-1: tracked remote branch later deleted on origin (upstreamGone)
    // - hotfix/v1: already checked out in worktreeDir (inOtherWorktree)
    git(repoA, ['branch', 'batch/merged-1', 'main']);
    git(repoA, ['branch', 'batch/merged-2', 'main']);

    git(repoA, ['switch', '-c', 'batch/gone-1', 'main']);
    git(repoA, ['push', '-u', 'origin', 'batch/gone-1']);
    git(repoA, ['switch', 'main']);
    git(repoA, ['push', 'origin', '--delete', 'batch/gone-1']);
    git(repoA, ['fetch', '--prune', 'origin']);

    git(repoA, ['switch', '-c', 'batch/unmerged-1', 'main']);
    writeFileSync(join(repoA, 'unmerged-1.txt'), 'wip 1\n', 'utf8');
    git(repoA, ['add', 'unmerged-1.txt']);
    git(repoA, ['commit', '-m', 'wip: unmerged 1']);

    git(repoA, ['switch', '-c', 'batch/unmerged-2', 'main']);
    writeFileSync(join(repoA, 'unmerged-2.txt'), 'wip 2\n', 'utf8');
    git(repoA, ['add', 'unmerged-2.txt']);
    git(repoA, ['commit', '-m', 'wip: unmerged 2']);
    git(repoA, ['switch', 'main']);

    const infoBefore = await getBranches(repoA);
    const byName = new Map(infoBefore.local.map((b) => [b.name, b]));
    assert.equal(byName.get('batch/merged-1')?.merged, true);
    assert.equal(byName.get('batch/unmerged-1')?.merged, false);
    assert.equal(byName.get('batch/gone-1')?.upstreamGone, true);
    assert.equal(byName.get('hotfix/v1')?.inOtherWorktree, true);
    assert.equal(byName.get('main')?.inOtherWorktree, false);

    // Reject empty & flag injection before mutating any branch
    await assert.rejects(() => deleteBranches(repoA, []), /至少选择/);
    await assert.rejects(() => deleteBranches(repoA, ['batch/merged-1', '--force']), /非法/);
    assert.ok((await getBranches(repoA)).local.some((b) => b.name === 'batch/merged-1'));

    // Safe batch delete (-d): deletes merged + gone, safely blocks unmerged, current, worktree, missing
    const safeRes = await deleteBranches(
      repoA,
      [
        'batch/merged-1',
        'batch/merged-2',
        'batch/merged-1', // duplicate should be deduplicated
        'batch/gone-1',
        'batch/unmerged-1',
        'main',
        'hotfix/v1',
        'batch/does-not-exist',
      ],
      { force: false }
    );
    assert.equal(safeRes.ok, true);
    assert.equal(safeRes.force, false);
    assert.deepEqual(safeRes.deleted, ['batch/merged-1', 'batch/merged-2', 'batch/gone-1']);

    const failedByBranch = new Map(safeRes.failed.map((f) => [f.branch, f]));
    assert.equal(failedByBranch.get('batch/unmerged-1')?.reason, 'unmerged');
    assert.equal(failedByBranch.get('main')?.reason, 'current');
    assert.equal(failedByBranch.get('hotfix/v1')?.reason, 'worktree');
    assert.equal(failedByBranch.get('batch/does-not-exist')?.reason, 'not_found');
    assert.equal(safeRes.branches.local.some((b) => b.name === 'batch/merged-1'), false);
    assert.equal(safeRes.branches.local.some((b) => b.name === 'batch/unmerged-1'), true);

    // Force batch delete (-D): removes unmerged while still protecting current & worktree
    const forceRes = await deleteBranches(repoA, ['batch/unmerged-1', 'hotfix/v1', 'main'], { force: true });
    assert.equal(forceRes.ok, true);
    assert.equal(forceRes.force, true);
    assert.deepEqual(forceRes.deleted, ['batch/unmerged-1']);
    assert.equal(forceRes.failed.length, 2);
    assert.equal(forceRes.branches.local.some((b) => b.name === 'batch/unmerged-1'), false);

    // Single force delete (-D)
    const singleForceRes = await deleteBranch(repoA, 'batch/unmerged-2', { force: true });
    assert.equal(singleForceRes.ok, true);
    assert.equal(singleForceRes.force, true);
    assert.equal((await getBranches(repoA)).local.some((b) => b.name === 'batch/unmerged-2'), false);
  });

  it('rejects flag/path injection and respects .git/index.lock', async () => {
    await assert.rejects(() => getCommitGraph(repoA, { ref: '--exec=touch /tmp/pwn' }), /非法/);
    await assert.rejects(() => getWorkingFileDiff(repoA, '../../etc/passwd', 'unstaged'), /越界/);
    await assert.rejects(() => commitChanges(repoA, '   '), /请输入 Commit/);

    const lockFile = join(repoA, '.git', 'index.lock');
    writeFileSync(lockFile, '', 'utf8');
    try {
      await assert.rejects(() => stageFiles(repoA, 'ALL'), /index\.lock/);
    } finally {
      rmSync(lockFile, { force: true });
    }
  });

  it('browses directories, marks git repos, toggles hidden dirs, and falls back to root when missing', () => {
    const hiddenDir = join(workspaceDir, '.hidden-folder');
    mkdirSync(hiddenDir, { recursive: true });

    const normal = browseDirectory(workspaceDir);
    assert.equal(normal.currentPath, workspaceDir);
    assert.equal(normal.fellBackToRoot, false);
    assert.equal(normal.isGitRepo, false);
    const repoAEntry = normal.entries.find((e) => e.name === 'service-java');
    const docsEntry = normal.entries.find((e) => e.name === 'docs-plain');
    assert.equal(repoAEntry?.isGitRepo, true);
    assert.equal(docsEntry?.isGitRepo, false);
    assert.equal(normal.entries.some((e) => e.name === '.hidden-folder'), false);

    const withHidden = browseDirectory(workspaceDir, { showHidden: true });
    assert.equal(withHidden.entries.some((e) => e.name === '.hidden-folder'), true);

    const insideRepo = browseDirectory(repoA, { showHidden: true });
    assert.equal(insideRepo.isGitRepo, true);
    assert.equal(insideRepo.entries.some((e) => e.name === '.git'), false);

    const missingPath = join(baseTmp, 'does-not-exist-dir');
    const missing = browseDirectory(missingPath);
    assert.equal(missing.currentPath, missing.rootPath);
    assert.equal(missing.fellBackToRoot, true);
    assert.equal(missing.requestedPath, missingPath);

    const filePath = join(repoA, 'README.md');
    const notDir = browseDirectory(filePath);
    assert.equal(notDir.currentPath, notDir.rootPath);
    assert.equal(notDir.fellBackToRoot, true);

    const empty = browseDirectory('');
    assert.equal(empty.currentPath, empty.rootPath);
    assert.equal(empty.fellBackToRoot, false);
  });
});
