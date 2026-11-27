const $ = (id) => document.getElementById(id);
const getSidecar = () => window.sidecar;

const GRAPH_COLORS = [
  '#60a5fa',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#a78bfa',
  '#fb7185',
  '#22d3ee',
  '#f97316',
];

const ICONS = {
  branch: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>`,
  refresh: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`,
  dirty: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  plus: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>`,
  minus: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg>`,
  trash: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  commit: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><line x1="3" y1="12" x2="9" y2="12"/><line x1="15" y1="12" x2="21" y2="12"/></svg>`,
  file: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>`,
  worktree: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><path d="M6.5 10v4a2 2 0 0 0 2 2H14"/></svg>`,
  pin: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/></svg>`,
  star: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
};

const EXTRA_ROOTS_KEY = 'git-tree:extra-roots:v1';
const SELECTED_REPO_PREFIX = 'git-tree:selected-repo:';

const state = {
  conversationId: 'default',
  workspaceUris: [],
  extraRoots: [],
  repos: [],
  activeRepoRoot: null,
  summary: null,
  branches: { current: '', local: [], remote: [] },
  activeTab: 'graph',
  graphCommits: [],
  graphMaxLanes: 1,
  graphSkip: 0,
  graphHasMore: false,
  graphRef: 'ALL',
  graphSearch: '',
  selectedCommitHash: null,
  selectedFileKey: null,
  changes: null,
  worktrees: [],
  repoStates: new Map(), // repoRoot -> { baselineHead, lastFingerprint, driftedFrom }
  drawerCopyText: '',
  drawerAskPrompt: '',
  drawerCherryPickHash: null,
};

// Action debounce & in-flight guard
const actionInFlight = new Set();
const actionLastFinished = new Map();

function createLoadingSpinnerSvg(small = false) {
  const tpl = document.createElement('template');
  tpl.innerHTML = `<svg class="ico${small ? ' ico-sm' : ''} ico-spin" data-temp-spinner="1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`;
  return tpl.content.firstElementChild;
}

async function withActionGuard(key, btnEl, fn, cooldownMs = 350) {
  const now = Date.now();
  if (actionInFlight.has(key)) return null;
  const last = actionLastFinished.get(key) || 0;
  if (now - last < cooldownMs) return null;

  actionInFlight.add(key);
  let origIco = null;
  let prevDisplay = '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.classList.add('is-loading');
    origIco = btnEl.querySelector(':scope > svg.ico');
    if (origIco) {
      prevDisplay = origIco.style.display;
      origIco.style.display = 'none';
      const spinnerEl = createLoadingSpinnerSvg(origIco.classList.contains('ico-sm'));
      origIco.before(spinnerEl);
    } else {
      const spinnerEl = createLoadingSpinnerSvg(true);
      btnEl.prepend(spinnerEl);
    }
  }
  try {
    return await fn();
  } finally {
    actionInFlight.delete(key);
    actionLastFinished.set(key, Date.now());
    if (btnEl) {
      btnEl.querySelectorAll('[data-temp-spinner="1"]').forEach((el) => el.remove());
      if (origIco) {
        origIco.style.display = prevDisplay;
      }
      btnEl.classList.remove('is-loading');
      btnEl.disabled = false;
    }
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 3000);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function fetchApi(path, body = null) {
  const s = getSidecar();
  if (s && typeof s.fetch === 'function') {
    const res = await s.fetch(path, {
      method: 'POST',
      body: JSON.stringify(body || {}),
    });
    return res.json();
  }
  const token = new URLSearchParams(window.location.search).get('token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['X-Sidecar-Token'] = token;
  const res = await fetch(path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body || {}),
  });
  return res.json();
}

async function resolveAllWorkspaceUris() {
  const s = getSidecar();
  const convId =
    s?.conversationId ||
    new URLSearchParams(window.location.search).get('conversationId') ||
    'default';
  state.conversationId = convId;

  const uris = new Set();
  if (convId && convId !== 'default') {
    try {
      const metaRes = await fetchApi('/_sidecar/get-conversation-metadata', {
        conversationId: convId,
      });
      const meta =
        metaRes?.response?.conversationMetadata?.metadata ||
        metaRes?.response?.conversation_metadata?.metadata;
      if (Array.isArray(meta?.workspaces)) {
        for (const w of meta.workspaces) {
          if (w?.workspaceFolderAbsoluteUri) uris.add(w.workspaceFolderAbsoluteUri);
        }
      }
      if (Array.isArray(meta?.workspaceUris)) {
        for (const u of meta.workspaceUris) {
          if (u) uris.add(u);
        }
      }
    } catch {}
  }

  if (s && typeof s.getWorkspaceUris === 'function') {
    try {
      const sidecarUris = await Promise.race([
        s.getWorkspaceUris(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 350)),
      ]);
      if (Array.isArray(sidecarUris)) {
        for (const u of sidecarUris) {
          if (u) uris.add(u);
        }
      }
    } catch {}
  }
  return Array.from(uris);
}

function loadExtraRoots() {
  try {
    const raw = localStorage.getItem(EXTRA_ROOTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveExtraRoots(list) {
  try {
    localStorage.setItem(EXTRA_ROOTS_KEY, JSON.stringify(list));
  } catch {}
}

function getRememberedRepo() {
  try {
    return localStorage.getItem(SELECTED_REPO_PREFIX + state.conversationId) || null;
  } catch {
    return null;
  }
}

function setRememberedRepo(repoRoot) {
  try {
    localStorage.setItem(SELECTED_REPO_PREFIX + state.conversationId, repoRoot);
  } catch {}
}

async function copyText(text, successMsg = '已复制到剪贴板') {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
    return;
  } catch {}
  const res = await fetchApi('/api/copy', { text });
  if (res.ok) showToast(successMsg);
  else showToast(`复制失败: ${res.error || ''}`);
}

async function askAgent(prompt) {
  if (!prompt) return;
  const agent = getSidecar()?.agent;
  if (agent && typeof agent.sendMessage === 'function') {
    try {
      await agent.sendMessage(prompt);
      showToast('已发送到当前 Agent 对话');
      return;
    } catch (err) {
      showToast(`发送失败: ${err.message}`);
    }
  }
  await copyText(prompt, '已复制提示词（可直接在输入框粘贴）');
}

function confirmModal({ title, html, confirmLabel = '确认执行', danger = true }) {
  return new Promise((resolve) => {
    $('confirm-title').textContent = title;
    $('confirm-body').innerHTML = html;
    const okBtn = $('btn-confirm-ok');
    okBtn.textContent = confirmLabel;
    okBtn.classList.toggle('btn-danger', danger);
    okBtn.classList.toggle('btn-primary', !danger);
    $('confirm-modal').hidden = false;

    const cleanup = (val) => {
      $('confirm-modal').hidden = true;
      okBtn.onclick = null;
      $('btn-confirm-cancel').onclick = null;
      resolve(val);
    };
    okBtn.onclick = () => cleanup(true);
    $('btn-confirm-cancel').onclick = () => cleanup(false);
  });
}

// ---------------------------------------------------------------------------
// Repo Discovery & Header / Flat Tiled List Rendering
// ---------------------------------------------------------------------------
function buildSyncBadgesHtml(repo, drift = false) {
  const parts = [];
  if (repo.conflictedCount > 0) {
    parts.push(`<span class="badge badge-conflict" title="合并冲突">!${repo.conflictedCount}</span>`);
  }
  if (repo.behind > 0) {
    parts.push(`<span class="badge badge-behind" title="可拉取远端更新">↓${repo.behind}</span>`);
  }
  if (repo.ahead > 0) {
    parts.push(`<span class="badge badge-ahead" title="有待推送提交">↑${repo.ahead}</span>`);
  }
  if (repo.dirtyCount > 0) {
    parts.push(`<span class="badge badge-dirty" title="未提交改动文件数">${ICONS.dirty}${repo.dirtyCount}</span>`);
  }
  if (drift) {
    parts.push(`<span class="badge badge-drift" title="外部 HEAD 已变更">Drift</span>`);
  }
  return parts.join('');
}

async function discoverAndSelectRepos(forcePreserveSelection = true) {
  const res = await fetchApi('/api/repos', {
    workspaceUris: state.workspaceUris,
    extraRoots: state.extraRoots,
  });
  if (!res.ok) {
    showToast(`扫描仓库失败: ${res.error}`);
    return;
  }
  state.repos = res.repos || [];

  if (state.repos.length === 0) {
    state.activeRepoRoot = null;
    state.summary = null;
    renderVisibility(false);
    renderHeader();
    return;
  }

  renderVisibility(true);
  const remembered = forcePreserveSelection
    ? state.activeRepoRoot || getRememberedRepo()
    : getRememberedRepo();
  const matched = state.repos.find((r) => r.repoRoot === remembered);
  state.activeRepoRoot = matched ? matched.repoRoot : state.repos[0].repoRoot;
  setRememberedRepo(state.activeRepoRoot);

  await loadActiveRepoAll({ resetGraph: true, updateBaseline: true });
}

function renderVisibility(hasRepo) {
  $('empty-state').hidden = hasRepo;
  $('action-toolbar').hidden = !hasRepo;
  $('tab-bar').hidden = !hasRepo;
  if (!hasRepo) {
    $('repo-list-section').hidden = true;
    $('btn-fetch-all').hidden = true;
    $('drift-banner').hidden = true;
    $('conflict-banner').hidden = true;
    $('tab-graph').hidden = true;
    $('tab-changes').hidden = true;
    $('tab-worktrees').hidden = true;
    closeDrawer();
  } else {
    $('tab-graph').hidden = state.activeTab !== 'graph';
    $('tab-changes').hidden = state.activeTab !== 'changes';
    $('tab-worktrees').hidden = state.activeTab !== 'worktrees';
  }
}

function renderRepoList() {
  const repos = state.repos;
  const isMulti = repos.length >= 2;
  $('repo-list-section').hidden = !isMulti;
  $('btn-fetch-all').hidden = !isMulti;
  if (!isMulti) return;

  $('repo-list-label').textContent = `工作区仓库 (${repos.length})`;

  let totalDirty = 0;
  let dirtyRepoCount = 0;
  let totalBehind = 0;
  let totalAhead = 0;
  let totalConflict = 0;
  for (const r of repos) {
    if (r.dirtyCount > 0) {
      totalDirty += r.dirtyCount;
      dirtyRepoCount += 1;
    }
    totalBehind += r.behind || 0;
    totalAhead += r.ahead || 0;
    totalConflict += r.conflictedCount || 0;
  }

  const summaryParts = [];
  if (totalConflict > 0) summaryParts.push(`<span class="badge badge-conflict" title="存在合并冲突">!${totalConflict}</span>`);
  if (totalBehind > 0) summaryParts.push(`<span class="badge badge-behind" title="可拉取提交总数">↓${totalBehind}</span>`);
  if (totalAhead > 0) summaryParts.push(`<span class="badge badge-ahead" title="待推送提交总数">↑${totalAhead}</span>`);
  if (totalDirty > 0) {
    summaryParts.push(
      `<span class="badge badge-dirty" title="共 ${dirtyRepoCount} 个仓库有 ${totalDirty} 处未提交变更">${ICONS.dirty}${totalDirty}</span>`
    );
  }
  $('repo-list-summary').innerHTML =
    summaryParts.length > 0 ? summaryParts.join('') : '<span class="badge badge-neutral">无变更</span>';

  const container = $('repo-list');
  container.innerHTML = repos
    .map((r) => {
      const rs = state.repoStates.get(r.repoRoot);
      const isDrifted = Boolean(rs?.driftedFrom && rs.driftedFrom !== r.head);
      const activeCls = r.repoRoot === state.activeRepoRoot ? 'active' : '';
      return `
        <div class="repo-tile ${activeCls}" data-root="${escapeHtml(r.repoRoot)}" title="${escapeHtml(r.repoRoot)}">
          <div class="repo-tile-left">
            <span class="repo-tile-name">${escapeHtml(r.name)}</span>
            <span class="repo-tile-branch">${escapeHtml(r.branch)}</span>
          </div>
          <div class="repo-tile-right">
            ${buildSyncBadgesHtml(r, isDrifted)}
            <button class="icon-btn-xs repo-tile-fetch" data-fetch-root="${escapeHtml(r.repoRoot)}" title="拉取此仓库远端 (git fetch)">
              ${ICONS.refresh}
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.repo-tile').forEach((tile) => {
    tile.addEventListener('click', async (e) => {
      if (e.target.closest('.repo-tile-fetch')) return;
      const root = tile.dataset.root;
      if (root === state.activeRepoRoot) return;
      state.activeRepoRoot = root;
      setRememberedRepo(root);
      closeDrawer();
      renderRepoList();
      await loadActiveRepoAll({ resetGraph: true, updateBaseline: true });
    });
  });

  container.querySelectorAll('.repo-tile-fetch').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const root = btn.dataset.fetchRoot;
      withActionGuard(`fetch:${root}`, btn, async () => {
        const res = await fetchApi('/api/fetch', { repoRoot: root });
        if (!res.ok) return showToast(`Fetch 失败: ${res.error}`);
        showToast('Fetch 完成');
        if (root === state.activeRepoRoot) {
          await loadActiveRepoAll({ resetGraph: true, updateBaseline: true });
        } else {
          await discoverAndSelectRepos(true);
        }
      });
    });
  });
}

function renderHeader() {
  const repos = state.repos;
  const active = state.summary || repos.find((r) => r.repoRoot === state.activeRepoRoot);

  if (repos.length === 0 || !active) {
    $('header-title').textContent = '未检测到 Git 仓库';
    $('repo-branch-pill').hidden = true;
    $('sync-badges').innerHTML = '';
    $('repo-list-section').hidden = true;
    $('btn-fetch-all').hidden = true;
    return;
  }

  $('header-title').textContent = active.name;
  $('repo-branch-pill').textContent = active.branch;
  $('repo-branch-pill').hidden = false;
  $('sync-badges').innerHTML = buildSyncBadgesHtml(active, false);

  renderRepoList();

  // Action toolbar button states (uniform neutral, subtle tint only when behind/ahead)
  $('btn-push').disabled = !active.hasRemote;
  $('btn-pull').disabled = !active.hasRemote;
  $('btn-pull-rebase').disabled = !active.hasRemote;
  $('btn-fetch').disabled = !active.hasRemote;

  $('btn-pull').classList.toggle('has-behind', active.behind > 0);
  $('pull-badge').textContent = `↓${active.behind}`;
  $('pull-badge').hidden = !(active.behind > 0);

  $('btn-push').classList.toggle('has-ahead', active.ahead > 0);
  $('push-badge').textContent = `↑${active.ahead}`;
  $('push-badge').hidden = !(active.ahead > 0);

  $('stash-count-badge').textContent = String(active.stashCount);
  $('stash-count-badge').hidden = !(active.stashCount > 0);
  $('btn-stash-pop').disabled = active.stashCount === 0;

  const badgeEl = $('changes-badge');
  if (active.dirtyCount > 0) {
    badgeEl.textContent = String(active.dirtyCount);
    badgeEl.hidden = false;
  } else {
    badgeEl.hidden = true;
  }
}

function updateRepoDrift(summary, { updateBaseline = false } = {}) {
  const root = summary.repoRoot;
  let rs = state.repoStates.get(root);
  if (!rs) {
    rs = { baselineHead: summary.head, lastFingerprint: summary.fingerprint, driftedFrom: null };
    state.repoStates.set(root, rs);
  }
  if (updateBaseline) {
    rs.baselineHead = summary.head;
    rs.driftedFrom = null;
  } else if (rs.baselineHead && summary.head && rs.baselineHead !== summary.head) {
    rs.driftedFrom = rs.baselineHead;
  }
  rs.lastFingerprint = summary.fingerprint;

  if (root === state.activeRepoRoot) {
    if (rs.driftedFrom && rs.driftedFrom !== summary.head) {
      $('drift-text').textContent = `外部检测到 HEAD 变更 (${rs.driftedFrom.slice(0, 7)} → ${summary.shortHead})`;
      $('drift-banner').hidden = false;
    } else {
      $('drift-banner').hidden = true;
    }
  }
}

async function loadActiveRepoAll({ resetGraph = false, updateBaseline = false } = {}) {
  if (!state.activeRepoRoot) return;
  const root = state.activeRepoRoot;

  const sumRes = await fetchApi('/api/summary', { repoRoot: root });
  if (!sumRes.ok) {
    showToast(`读取仓库失败: ${sumRes.error}`);
    return;
  }
  state.summary = sumRes.summary;
  state.branches = sumRes.branches || { current: '', local: [], remote: [] };
  updateRepoDrift(sumRes.summary, { updateBaseline });

  const idx = state.repos.findIndex((r) => r.repoRoot === root);
  if (idx !== -1) {
    state.repos[idx] = { ...state.repos[idx], ...sumRes.summary };
  }

  renderHeader();
  renderBranchFilterOptions();

  if (sumRes.summary.conflictedCount > 0) {
    $('conflict-text').textContent = `当前有 ${sumRes.summary.conflictedCount} 个冲突文件待解决`;
    $('conflict-banner').hidden = false;
  } else {
    $('conflict-banner').hidden = true;
  }

  await Promise.all([
    loadGraph({ reset: resetGraph }),
    loadChanges(),
    state.activeTab === 'worktrees' ? loadWorktrees() : Promise.resolve(),
  ]);
}

function renderBranchFilterOptions() {
  const sel = $('graph-ref-filter');
  const prev = state.graphRef;
  const localOpts = (state.branches.local || [])
    .map((b) => `<option value="${escapeHtml(b.name)}">${b.current ? '* ' : ''}${escapeHtml(b.name)}</option>`)
    .join('');
  const remoteOpts = (state.branches.remote || [])
    .map((b) => `<option value="${escapeHtml(b.name)}">${escapeHtml(b.name)}</option>`)
    .join('');
  sel.innerHTML = [
    `<option value="ALL">全部分支</option>`,
    `<option value="CURRENT">仅当前分支 (HEAD)</option>`,
    localOpts ? `<optgroup label="本地分支">${localOpts}</optgroup>` : '',
    remoteOpts ? `<optgroup label="远程分支">${remoteOpts}</optgroup>` : '',
  ].join('');
  sel.value = Array.from(sel.options).some((o) => o.value === prev) ? prev : 'ALL';
  state.graphRef = sel.value;
}

// ---------------------------------------------------------------------------
// Tab 1: Commit Graph
// ---------------------------------------------------------------------------
async function loadGraph({ reset = false } = {}) {
  if (!state.activeRepoRoot) return;
  if (reset) state.graphSkip = 0;

  const res = await fetchApi('/api/graph', {
    repoRoot: state.activeRepoRoot,
    ref: state.graphRef,
    search: state.graphSearch,
    limit: 80,
    skip: state.graphSkip,
  });
  if (!res.ok) {
    $('graph-list').innerHTML = `<div class="empty-state">${escapeHtml(res.error)}</div>`;
    return;
  }

  if (reset) {
    state.graphCommits = res.commits || [];
  } else {
    state.graphCommits = [...state.graphCommits, ...(res.commits || [])];
  }
  state.graphMaxLanes = res.maxLanes || 1;
  state.graphHasMore = Boolean(res.hasMore);
  $('graph-load-more-wrap').hidden = !state.graphHasMore;

  renderGraphList();
}

function buildRowSvg(commit, maxLanes) {
  const laneW = 14;
  const rowH = 38;
  const midY = rowH / 2;
  const width = Math.max(maxLanes, 1) * laneW + 8;
  const cx = (col) => col * laneW + laneW / 2 + 2;
  const color = (idx) => GRAPH_COLORS[idx % GRAPH_COLORS.length];

  const parts = [];
  for (const p of commit.passLanes || []) {
    const x = cx(p.col);
    parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${rowH}" stroke="${color(p.colorIdx)}" stroke-width="2" />`);
  }
  for (const e of commit.inEdges || []) {
    const x1 = cx(e.from);
    const x2 = cx(e.to);
    parts.push(
      `<path d="M ${x1} 0 C ${x1} ${midY * 0.6}, ${x2} ${midY * 0.4}, ${x2} ${midY}" fill="none" stroke="${color(
        e.colorIdx
      )}" stroke-width="2" />`
    );
  }
  const ownX = cx(commit.lane);
  const hasTopOwn = (commit.inEdges || []).length > 0 || state.graphCommits[0]?.hash !== commit.hash;
  if (hasTopOwn) {
    parts.push(`<line x1="${ownX}" y1="0" x2="${ownX}" y2="${midY}" stroke="${color(commit.colorIdx)}" stroke-width="2" />`);
  }

  for (const e of commit.outEdges || []) {
    const x1 = cx(e.from);
    const x2 = cx(e.to);
    if (x1 === x2) {
      parts.push(`<line x1="${x1}" y1="${midY}" x2="${x2}" y2="${rowH}" stroke="${color(e.colorIdx)}" stroke-width="2" />`);
    } else {
      parts.push(
        `<path d="M ${x1} ${midY} C ${x1} ${midY + (rowH - midY) * 0.6}, ${x2} ${
          midY + (rowH - midY) * 0.4
        }, ${x2} ${rowH}" fill="none" stroke="${color(e.colorIdx)}" stroke-width="2" />`
      );
    }
  }

  const nodeColor = color(commit.colorIdx);
  if (commit.isMerge) {
    parts.push(`<circle cx="${ownX}" cy="${midY}" r="5" fill="var(--bg-primary)" stroke="${nodeColor}" stroke-width="2.5" />`);
  } else {
    parts.push(`<circle cx="${ownX}" cy="${midY}" r="4.2" fill="${nodeColor}" stroke="var(--bg-primary)" stroke-width="1.5" />`);
  }

  return `<svg width="${width}" height="${rowH}" viewBox="0 0 ${width} ${rowH}">${parts.join('')}</svg>`;
}

function renderGraphList() {
  const container = $('graph-list');
  if (state.graphCommits.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-desc">没有匹配的提交记录</div></div>';
    return;
  }

  container.innerHTML = state.graphCommits
    .map((c) => {
      const refsHtml = (c.refs || [])
        .map((r) => `<span class="ref-badge ref-${r.type}">${escapeHtml(r.label)}</span>`)
        .join('');
      const selectedClass = state.selectedCommitHash === c.hash ? 'selected' : '';
      return `
        <div class="graph-row ${selectedClass}" data-hash="${escapeHtml(c.hash)}">
          <div class="graph-svg-cell">${buildRowSvg(c, state.graphMaxLanes)}</div>
          <div class="commit-main">
            <div class="commit-top">
              ${refsHtml}
              <span class="commit-subject" title="${escapeHtml(c.subject)}">${escapeHtml(c.subject)}</span>
            </div>
            <div class="commit-meta">
              <span class="commit-hash">${escapeHtml(c.shortHash)}</span>
              <span>${escapeHtml(c.author)}</span>
              <span>${escapeHtml(c.relDate)}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.graph-row').forEach((row) => {
    row.addEventListener('click', () => openCommitDetail(row.dataset.hash));
  });
}

// ---------------------------------------------------------------------------
// Tab 2: Working Changes
// ---------------------------------------------------------------------------
async function loadChanges() {
  if (!state.activeRepoRoot) return;
  const res = await fetchApi('/api/changes', { repoRoot: state.activeRepoRoot });
  if (!res.ok) return;
  state.changes = res.changes;
  renderChanges();
}

function renderChangeGroup(title, items, scope) {
  if (!items || items.length === 0) return '';
  const rows = items
    .map((it) => {
      const statHtml =
        it.binary
          ? '<span class="numstat">BIN</span>'
          : it.additions != null || it.deletions != null
            ? `<span class="numstat"><span class="num-add">+${it.additions ?? 0}</span> <span class="num-del">-${it.deletions ?? 0}</span></span>`
            : '';
      const actionBtn =
        scope === 'staged'
          ? `<button class="icon-btn-xs act-unstage" data-path="${escapeHtml(it.path)}" title="取消暂存">${ICONS.minus}</button>`
          : `<button class="icon-btn-xs act-stage" data-path="${escapeHtml(it.path)}" title="暂存">${ICONS.plus}</button>`;
      const discardBtn =
        scope === 'conflicted'
          ? ''
          : `<button class="icon-btn-xs act-discard" data-path="${escapeHtml(it.path)}" data-scope="${scope}" title="安全丢弃改动">${ICONS.trash}</button>`;
      const selected = state.selectedFileKey === `${scope}:${it.path}` ? 'selected' : '';
      return `
        <div class="change-row ${selected}" data-path="${escapeHtml(it.path)}" data-scope="${scope}">
          <div class="change-file-left">
            <span class="status-badge st-${escapeHtml(it.status[0])}">${escapeHtml(it.status)}</span>
            <span class="change-path" title="${escapeHtml(it.path)}">${escapeHtml(it.path)}</span>
          </div>
          <div class="change-right">
            ${statHtml}
            ${actionBtn}
            ${discardBtn}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="change-group-header">
      <span>${title}</span>
      <span>${items.length}</span>
    </div>
    ${rows}
  `;
}

function renderChanges() {
  const c = state.changes;
  const el = $('changes-container');
  if (!c) {
    el.innerHTML = '';
    return;
  }
  const html = [
    renderChangeGroup('冲突文件 (Conflicted)', c.conflicted, 'conflicted'),
    renderChangeGroup('已暂存 (Staged)', c.staged, 'staged'),
    renderChangeGroup('未暂存 (Unstaged)', c.unstaged, 'unstaged'),
    renderChangeGroup('未跟踪 (Untracked)', c.untracked, 'untracked'),
  ]
    .filter(Boolean)
    .join('');

  el.innerHTML = html || '<div class="empty-state"><div class="empty-desc">工作区很干净，没有待提交改动</div></div>';

  el.querySelectorAll('.change-row').forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openWorkingDiff(row.dataset.path, row.dataset.scope);
    });
  });

  el.querySelectorAll('.act-stage').forEach((btn) => {
    btn.addEventListener('click', () =>
      withActionGuard(`stage:${btn.dataset.path}`, btn, () =>
        runWriteAction('/api/stage', { paths: [btn.dataset.path] }, '已暂存')
      )
    );
  });
  el.querySelectorAll('.act-unstage').forEach((btn) => {
    btn.addEventListener('click', () =>
      withActionGuard(`unstage:${btn.dataset.path}`, btn, () =>
        runWriteAction('/api/unstage', { paths: [btn.dataset.path] }, '已取消暂存')
      )
    );
  });
  el.querySelectorAll('.act-discard').forEach((btn) => {
    btn.addEventListener('click', () =>
      withActionGuard(`discard:${btn.dataset.path}`, btn, async () => {
        const filePath = btn.dataset.path;
        const scope = btn.dataset.scope;
        const msg =
          scope === 'untracked'
            ? `确定将未跟踪文件 <b>${escapeHtml(filePath)}</b> 移至 macOS 废纸篓吗？`
            : `确定丢弃 <b>${escapeHtml(filePath)}</b> 的当前改动并恢复到上次提交状态吗？此改动无法从 Git 找回。`;
        const ok = await confirmModal({ title: '确认丢弃文件改动', html: msg, confirmLabel: '确认丢弃' });
        if (ok) {
          await runWriteAction('/api/discard', { filePath, scope }, '已安全清理');
          if (state.selectedFileKey === `${scope}:${filePath}`) closeDrawer();
        }
      })
    );
  });
}

// ---------------------------------------------------------------------------
// Tab 3: Worktrees & Branches
// ---------------------------------------------------------------------------
async function loadWorktrees() {
  if (!state.activeRepoRoot) return;
  const res = await fetchApi('/api/worktrees', { repoRoot: state.activeRepoRoot });
  if (!res.ok) return;
  state.worktrees = res.worktrees || [];
  state.branches = res.branches || state.branches;
  renderWorktreesAndBranches();
}

function renderWorktreesAndBranches() {
  const el = $('worktrees-container');
  const wtHtml = (state.worktrees || [])
    .map(
      (w) => `
      <div class="wt-item">
        <div class="wt-info">
          <div class="wt-branch">
            ${w.isCurrent ? ICONS.pin : ICONS.worktree}
            <span>${escapeHtml(w.branch || (w.detached ? `detached@${w.shortHead}` : w.shortHead))}</span>
            ${w.isCurrent ? '<span class="ref-badge ref-head">当前</span>' : ''}
          </div>
          <div class="wt-path" title="${escapeHtml(w.path)}">${escapeHtml(w.path)}</div>
        </div>
        ${
          !w.isCurrent
            ? `<button class="btn btn-xs act-switch-wt" data-path="${escapeHtml(w.path)}">查看此目录</button>`
            : ''
        }
      </div>`
    )
    .join('');

  const brHtml = (state.branches?.local || [])
    .map(
      (b) => `
      <div class="br-item">
        <div class="br-info">
          <div class="br-name">
            ${b.current ? ICONS.star : ''}
            <span>${escapeHtml(b.name)}</span>
            ${b.track ? `<span class="badge badge-neutral">${escapeHtml(b.track)}</span>` : ''}
          </div>
          <div class="br-meta">${escapeHtml(b.hash)} · ${escapeHtml(b.relDate)} · ${escapeHtml(b.subject)}</div>
        </div>
        <div class="br-actions">
          ${
            !b.current
              ? `<button class="btn btn-xs act-switch-br" data-branch="${escapeHtml(b.name)}">切换</button>
                 <button class="btn btn-xs act-merge-br" data-branch="${escapeHtml(b.name)}">合并</button>
                 <button class="btn btn-xs btn-danger-outline act-del-br" data-branch="${escapeHtml(b.name)}" title="安全删除 (git branch -d)">删</button>`
              : ''
          }
        </div>
      </div>`
    )
    .join('');

  const remoteBranches = state.branches?.remote || [];
  const renderRemoteRows = (items) =>
    items
      .map(
        (b) => `
        <div class="br-item">
          <div class="br-info">
            <div class="br-name">
              <span>${escapeHtml(b.name)}</span>
            </div>
            <div class="br-meta">${escapeHtml(b.hash)} · ${escapeHtml(b.relDate)} · ${escapeHtml(b.subject)}</div>
          </div>
          <div class="br-actions">
            <button class="btn btn-xs act-switch-br" data-branch="${escapeHtml(b.name)}" title="检出并跟踪远程分支">检出</button>
            <button class="btn btn-xs act-merge-br" data-branch="${escapeHtml(b.name)}">合并</button>
          </div>
        </div>`
      )
      .join('');

  el.innerHTML = `
    <div class="section-card">
      <div class="section-title">Worktrees (${state.worktrees.length})</div>
      ${wtHtml || '<div class="empty-desc">无额外 Worktree</div>'}
    </div>
    <div class="section-card">
      <div class="section-title">本地分支 (${state.branches?.local?.length || 0})</div>
      ${brHtml || '<div class="empty-desc">暂无本地分支</div>'}
    </div>
    <div class="section-card">
      <div class="section-header-row">
        <div class="section-title">远程分支 (${remoteBranches.length})</div>
        ${remoteBranches.length > 6 ? `<input type="text" id="remote-branch-filter" class="section-search" placeholder="筛选远程分支..." autocomplete="off" />` : ''}
      </div>
      <div id="remote-branches-list">${renderRemoteRows(remoteBranches) || '<div class="empty-desc">暂无远程分支</div>'}</div>
    </div>
  `;

  const bindBranchRowActions = (scopeEl) => {
    scopeEl.querySelectorAll('.act-switch-br').forEach((btn) => {
      btn.addEventListener('click', () =>
        withActionGuard(`switch:${btn.dataset.branch}`, btn, () =>
          runWriteAction('/api/switch-branch', { branch: btn.dataset.branch }, `已切换到 ${btn.dataset.branch}`)
        )
      );
    });

    scopeEl.querySelectorAll('.act-merge-br').forEach((btn) => {
      btn.addEventListener('click', () =>
        withActionGuard(`merge:${btn.dataset.branch}`, btn, async () => {
          const br = btn.dataset.branch;
          const ok = await confirmModal({
            title: '确认合并分支',
            html: `确定将分支 <b>${escapeHtml(br)}</b> 合并到当前分支 <b>${escapeHtml(state.summary?.branch || 'HEAD')}</b> 吗？`,
            confirmLabel: '确认合并',
            danger: false,
          });
          if (ok) {
            await runWriteAction('/api/merge', { branch: br }, `已合并 ${br}`);
          }
        })
      );
    });
  };

  const remoteFilterEl = $('remote-branch-filter');
  if (remoteFilterEl) {
    remoteFilterEl.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      const filtered = q ? remoteBranches.filter((b) => b.name.toLowerCase().includes(q)) : remoteBranches;
      const listEl = $('remote-branches-list');
      listEl.innerHTML = renderRemoteRows(filtered) || '<div class="empty-desc">无匹配远程分支</div>';
      bindBranchRowActions(listEl);
    });
  }

  el.querySelectorAll('.act-switch-wt').forEach((btn) => {
    btn.addEventListener('click', () =>
      withActionGuard(`wt:${btn.dataset.path}`, btn, async () => {
        const p = btn.dataset.path;
        if (!state.extraRoots.includes(p)) {
          state.extraRoots.push(p);
          saveExtraRoots(state.extraRoots);
        }
        state.activeRepoRoot = p;
        setRememberedRepo(p);
        await discoverAndSelectRepos(true);
      })
    );
  });

  bindBranchRowActions(el);

  el.querySelectorAll('.act-del-br').forEach((btn) => {
    btn.addEventListener('click', () =>
      withActionGuard(`delbr:${btn.dataset.branch}`, btn, async () => {
        const br = btn.dataset.branch;
        const ok = await confirmModal({
          title: '确认安全删除本地分支',
          html: `确定使用 <code>git branch -d</code> 删除分支 <b>${escapeHtml(br)}</b> 吗？（若包含未合并提交会被安全阻止）`,
          confirmLabel: '删除分支',
        });
        if (ok) {
          await runWriteAction('/api/delete-branch', { branch: br }, `已删除分支 ${br}`);
        }
      })
    );
  });
}

// ---------------------------------------------------------------------------
// Detail & Diff Drawer
// ---------------------------------------------------------------------------
function renderDiffTable(diffRes) {
  if (!diffRes || !diffRes.diff) {
    return '<div class="empty-desc">（无文本差异）</div>';
  }
  if (diffRes.binary) {
    return `<div class="diff-notice">${escapeHtml(diffRes.diff)}</div>`;
  }
  const notice = diffRes.truncated
    ? `<div class="diff-notice">Diff 过大，已安全截断至前 1200 行 / 128 KB（总计 ${diffRes.totalLines} 行）</div>`
    : '';

  const lines = diffRes.diff.split('\n');
  let oldLn = 0;
  let newLn = 0;
  const rows = [];

  for (const line of lines) {
    if (line.startsWith('@@')) {
      const m = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (m) {
        oldLn = parseInt(m[1], 10);
        newLn = parseInt(m[2], 10);
      }
      rows.push(`<tr class="diff-line-hunk"><td class="diff-ln"></td><td class="diff-ln"></td><td class="diff-code">${escapeHtml(line)}</td></tr>`);
    } else if (
      line.startsWith('diff --git') ||
      line.startsWith('index ') ||
      line.startsWith('--- ') ||
      line.startsWith('+++ ') ||
      line.startsWith('new file mode') ||
      line.startsWith('deleted file mode')
    ) {
      rows.push(`<tr class="diff-line-meta"><td class="diff-ln"></td><td class="diff-ln"></td><td class="diff-code">${escapeHtml(line)}</td></tr>`);
    } else if (line.startsWith('+')) {
      rows.push(`<tr class="diff-line-add"><td class="diff-ln"></td><td class="diff-ln">${newLn++}</td><td class="diff-code">${escapeHtml(line)}</td></tr>`);
    } else if (line.startsWith('-')) {
      rows.push(`<tr class="diff-line-del"><td class="diff-ln">${oldLn++}</td><td class="diff-ln"></td><td class="diff-code">${escapeHtml(line)}</td></tr>`);
    } else {
      rows.push(`<tr><td class="diff-ln">${oldLn++}</td><td class="diff-ln">${newLn++}</td><td class="diff-code">${escapeHtml(line)}</td></tr>`);
    }
  }

  return `${notice}<table class="diff-table"><tbody>${rows.join('')}</tbody></table>`;
}

function openDrawer({ iconSvg, title, subtitle, copyValue, askPrompt, cherryPickHash = null, html }) {
  $('drawer-icon').innerHTML = iconSvg || ICONS.file;
  $('drawer-title').textContent = title;
  $('drawer-subtitle').textContent = subtitle || '';
  $('drawer-body').innerHTML = html;
  state.drawerCopyText = copyValue || '';
  state.drawerAskPrompt = askPrompt || '';
  state.drawerCherryPickHash = cherryPickHash;
  $('btn-drawer-cherrypick').hidden = !cherryPickHash;
  $('detail-resizer').hidden = false;
  $('detail-drawer').hidden = false;
}

function closeDrawer() {
  $('detail-resizer').hidden = true;
  $('detail-drawer').hidden = true;
  state.selectedCommitHash = null;
  state.selectedFileKey = null;
}

async function openCommitDetail(hash) {
  state.selectedCommitHash = hash;
  renderGraphList();

  const res = await fetchApi('/api/commit-detail', {
    repoRoot: state.activeRepoRoot,
    hash,
  });
  if (!res.ok) {
    showToast(`获取提交详情失败: ${res.error}`);
    return;
  }
  const d = res.detail;
  const filesHtml = d.files
    .map(
      (f) => `
      <div class="change-row commit-file-item" data-path="${escapeHtml(f.path)}">
        <div class="change-file-left">
          <span class="status-badge st-${escapeHtml(f.status[0])}">${escapeHtml(f.status)}</span>
          <span class="change-path">${escapeHtml(f.path)}</span>
        </div>
        <div class="change-right">
          ${
            f.binary
              ? '<span class="numstat">BIN</span>'
              : `<span class="numstat"><span class="num-add">+${f.additions ?? 0}</span> <span class="num-del">-${f.deletions ?? 0}</span></span>`
          }
        </div>
      </div>`
    )
    .join('');

  const html = `
    <div class="commit-detail-meta">
      <div class="commit-detail-subject">${escapeHtml(d.subject)}</div>
      <div class="commit-meta">${escapeHtml(d.author)} &lt;${escapeHtml(d.email)}&gt; · ${escapeHtml(d.relDate)}</div>
      ${d.body ? `<div class="commit-detail-body">${escapeHtml(d.body)}</div>` : ''}
    </div>
    <div class="commit-files-list">${filesHtml || '<div class="empty-desc" style="padding:8px;">无文件改动</div>'}</div>
    <div id="commit-diff-slot"></div>
  `;

  openDrawer({
    iconSvg: ICONS.commit,
    title: d.shortHash,
    subtitle: `${d.files.length} 个文件`,
    copyValue: d.hash,
    askPrompt: `请帮我分析仓库 ${state.summary?.name || ''} 的提交 ${d.shortHash}（${d.subject}）的改动与潜在影响。`,
    cherryPickHash: d.hash,
    html,
  });

  $('drawer-body').querySelectorAll('.commit-file-item').forEach((row) => {
    row.addEventListener('click', async () => {
      $('drawer-body').querySelectorAll('.commit-file-item').forEach((r) => r.classList.remove('selected'));
      row.classList.add('selected');
      const slot = $('commit-diff-slot');
      slot.innerHTML = '<div class="empty-desc">正在加载 Diff...</div>';
      const diffRes = await fetchApi('/api/commit-diff', {
        repoRoot: state.activeRepoRoot,
        hash: d.hash,
        filePath: row.dataset.path,
      });
      slot.innerHTML = diffRes.ok ? renderDiffTable(diffRes) : `<div class="diff-notice">${escapeHtml(diffRes.error)}</div>`;
    });
  });

  if (d.files.length > 0) {
    $('drawer-body').querySelector('.commit-file-item')?.click();
  }
}

async function openWorkingDiff(filePath, scope) {
  state.selectedFileKey = `${scope}:${filePath}`;
  renderChanges();

  const res = await fetchApi('/api/working-diff', {
    repoRoot: state.activeRepoRoot,
    filePath,
    scope,
  });
  if (!res.ok) {
    showToast(`读取 Diff 失败: ${res.error}`);
    return;
  }

  openDrawer({
    iconSvg: ICONS.file,
    title: filePath,
    subtitle: scope,
    copyValue: `@${filePath}`,
    askPrompt: `请帮我 Review 工作区文件 @${filePath}（${scope}）的当前改动。`,
    html: renderDiffTable(res),
  });
}

// ---------------------------------------------------------------------------
// Write Action Runner
// ---------------------------------------------------------------------------
async function runWriteAction(endpoint, payload, okMsg) {
  if (!state.activeRepoRoot) return null;
  const res = await fetchApi(endpoint, { repoRoot: state.activeRepoRoot, ...payload });
  if (res.conflicted) {
    showToast(res.error);
    await loadActiveRepoAll({ resetGraph: true, updateBaseline: true });
    return res;
  }
  if (!res.ok) {
    showToast(`操作失败: ${res.error}`);
    return res;
  }
  showToast(okMsg);
  await loadActiveRepoAll({ resetGraph: true, updateBaseline: true });
  return res;
}

// ---------------------------------------------------------------------------
// Polling & Resizer
// ---------------------------------------------------------------------------
let pollTimer = null;
function startPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    if (document.hidden || !state.activeRepoRoot) return;
    const res = await fetchApi('/api/summary', { repoRoot: state.activeRepoRoot });
    if (!res.ok) return;
    const prev = state.repoStates.get(state.activeRepoRoot);
    if (!prev || prev.lastFingerprint !== res.summary.fingerprint) {
      state.summary = res.summary;
      state.branches = res.branches || state.branches;
      updateRepoDrift(res.summary, { updateBaseline: false });
      const idx = state.repos.findIndex((r) => r.repoRoot === state.activeRepoRoot);
      if (idx !== -1) state.repos[idx] = { ...state.repos[idx], ...res.summary };
      renderHeader();
      await loadChanges();
      if (state.activeTab === 'graph') await loadGraph({ reset: true });
      if (state.activeTab === 'worktrees') await loadWorktrees();
    }
  }, 5000);
}

function initResizer() {
  const resizer = $('detail-resizer');
  const drawer = $('detail-drawer');
  let dragging = false;
  resizer.addEventListener('mousedown', (e) => {
    dragging = true;
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const total = document.body.clientHeight;
    const newH = Math.min(Math.max(total - e.clientY, 140), total * 0.78);
    drawer.style.height = `${newH}px`;
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
}

// ---------------------------------------------------------------------------
// Event Wiring & Bootstrap
// ---------------------------------------------------------------------------
function wireEvents() {
  $('repo-list-header').addEventListener('click', () => {
    $('repo-list-section').classList.toggle('collapsed');
  });

  $('btn-refresh').addEventListener('click', () =>
    withActionGuard('refresh-all', $('btn-refresh'), () => discoverAndSelectRepos(true))
  );

  const openPathBar = () => {
    $('path-input-bar').hidden = false;
    $('manual-path-input').focus();
  };
  $('btn-add-folder').addEventListener('click', openPathBar);
  $('btn-empty-add').addEventListener('click', openPathBar);
  $('btn-cancel-path').addEventListener('click', () => {
    $('path-input-bar').hidden = true;
  });
  $('btn-apply-path').addEventListener('click', () =>
    withActionGuard('apply-path', $('btn-apply-path'), async () => {
      const p = $('manual-path-input').value.trim();
      if (!p) return;
      if (!state.extraRoots.includes(p)) {
        state.extraRoots.push(p);
        saveExtraRoots(state.extraRoots);
      }
      $('path-input-bar').hidden = true;
      $('manual-path-input').value = '';
      state.activeRepoRoot = p;
      await discoverAndSelectRepos(true);
    })
  );

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.activeTab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      $('tab-graph').hidden = state.activeTab !== 'graph';
      $('tab-changes').hidden = state.activeTab !== 'changes';
      $('tab-worktrees').hidden = state.activeTab !== 'worktrees';
      if (state.activeTab === 'worktrees') await loadWorktrees();
    });
  });

  $('graph-ref-filter').addEventListener('change', (e) => {
    state.graphRef = e.target.value;
    loadGraph({ reset: true });
  });

  let searchDebounce = null;
  $('graph-search').addEventListener('input', (e) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      state.graphSearch = e.target.value;
      loadGraph({ reset: true });
    }, 220);
  });

  $('btn-load-more').addEventListener('click', () =>
    withActionGuard('load-more', $('btn-load-more'), async () => {
      state.graphSkip += 80;
      await loadGraph({ reset: false });
    })
  );

  // Toolbar write actions with debounce & loading lock
  $('btn-fetch').addEventListener('click', () =>
    withActionGuard('fetch', $('btn-fetch'), () => runWriteAction('/api/fetch', {}, 'Fetch 完成'))
  );
  $('btn-fetch-all').addEventListener('click', () =>
    withActionGuard('fetch-all', $('btn-fetch-all'), async () => {
      const res = await fetchApi('/api/fetch-all', { repoRoots: state.repos.map((r) => r.repoRoot) });
      if (!res.ok) return showToast(`Fetch All 失败: ${res.error}`);
      const failed = (res.results || []).filter((r) => !r.ok);
      showToast(failed.length ? `部分 Fetch 失败 (${failed.length})` : `已拉取全部 ${state.repos.length} 个仓库`);
      await discoverAndSelectRepos(true);
    })
  );
  $('btn-pull').addEventListener('click', () =>
    withActionGuard('pull', $('btn-pull'), () => runWriteAction('/api/pull', { rebase: false }, 'Pull 完成'))
  );
  $('btn-pull-rebase').addEventListener('click', () =>
    withActionGuard('pull-rebase', $('btn-pull-rebase'), () => runWriteAction('/api/pull', { rebase: true }, 'Pull --rebase 完成'))
  );
  $('btn-push').addEventListener('click', () =>
    withActionGuard('push', $('btn-push'), () => runWriteAction('/api/push', {}, 'Push 完成'))
  );

  $('btn-stash-push').addEventListener('click', () =>
    withActionGuard('stash-push', $('btn-stash-push'), () =>
      runWriteAction('/api/stash', { action: 'push', message: 'git-tree stash' }, '已 Stash 暂存改动')
    )
  );
  $('btn-stash-pop').addEventListener('click', () =>
    withActionGuard('stash-pop', $('btn-stash-pop'), () =>
      runWriteAction('/api/stash', { action: 'pop' }, '已恢复最近 Stash')
    )
  );

  // Branch create modal
  $('btn-new-branch').addEventListener('click', () => {
    $('new-branch-name').value = '';
    $('new-branch-start').value = '';
    $('branch-modal').hidden = false;
    $('new-branch-name').focus();
  });
  $('btn-branch-cancel').addEventListener('click', () => {
    $('branch-modal').hidden = true;
  });
  $('btn-branch-create').addEventListener('click', () =>
    withActionGuard('create-branch', $('btn-branch-create'), async () => {
      const name = $('new-branch-name').value.trim();
      const startPoint = $('new-branch-start').value.trim();
      if (!name) return;
      $('branch-modal').hidden = true;
      await runWriteAction('/api/create-branch', { name, startPoint }, `已创建并切换到 ${name}`);
    })
  );

  // Changes actions
  $('btn-stage-all').addEventListener('click', () =>
    withActionGuard('stage-all', $('btn-stage-all'), () => runWriteAction('/api/stage', { paths: 'ALL' }, '已全部暂存'))
  );
  $('btn-unstage-all').addEventListener('click', () =>
    withActionGuard('unstage-all', $('btn-unstage-all'), () => runWriteAction('/api/unstage', { paths: 'ALL' }, '已全部取消暂存'))
  );

  const doCommit = (pushAfter, btn) =>
    withActionGuard(pushAfter ? 'commit-push' : 'commit', btn, async () => {
      const message = $('commit-message').value.trim();
      if (!message) return showToast('请输入 Commit 提交信息');
      const res = await runWriteAction('/api/commit', { message, pushAfter }, pushAfter ? 'Commit & Push 完成' : 'Commit 完成');
      if (res?.ok) $('commit-message').value = '';
    });

  $('btn-commit').addEventListener('click', () => doCommit(false, $('btn-commit')));
  $('btn-commit-push').addEventListener('click', () => doCommit(true, $('btn-commit-push')));
  $('commit-message').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      doCommit(false, $('btn-commit'));
    }
  });

  $('btn-undo-commit').addEventListener('click', () =>
    withActionGuard('undo-commit', $('btn-undo-commit'), async () => {
      const ok = await confirmModal({
        title: '确认软回退最近一次提交',
        html: '将执行 <code>git reset --soft HEAD~1</code>，撤销最近一次提交但<b>完整保留所有改动在暂存区</b>。确定执行吗？',
        confirmLabel: '确认软回退',
      });
      if (ok) await runWriteAction('/api/undo-last-commit', {}, '已软回退 HEAD~1（改动保留在暂存区）');
    })
  );

  // Drift & Conflict banners
  $('btn-drift-refresh').addEventListener('click', () =>
    withActionGuard('drift-refresh', $('btn-drift-refresh'), () =>
      loadActiveRepoAll({ resetGraph: true, updateBaseline: true })
    )
  );
  $('btn-drift-dismiss').addEventListener('click', () => {
    if (state.summary) updateRepoDrift(state.summary, { updateBaseline: true });
    $('drift-banner').hidden = true;
    renderRepoList();
  });
  $('btn-drift-ask').addEventListener('click', () => {
    const rs = state.repoStates.get(state.activeRepoRoot);
    askAgent(
      `注意：外部终端/IDE 修改了仓库 ${state.summary?.name || ''} 的 HEAD（从 ${rs?.driftedFrom?.slice(0, 7) || ''} 变更为 ${state.summary?.shortHead || ''}），请先基于最新提交状态继续工作。`
    );
  });
  $('btn-conflict-ask').addEventListener('click', () => {
    const files = (state.changes?.conflicted || []).map((c) => c.path).join(', ');
    askAgent(`仓库 ${state.summary?.name || ''} 当前存在 Git 合并冲突文件：${files}。请帮我检查冲突标记并协助解决。`);
  });

  // Drawer actions
  $('btn-drawer-close').addEventListener('click', closeDrawer);
  $('btn-drawer-copy').addEventListener('click', () => copyText(state.drawerCopyText));
  $('btn-drawer-ask').addEventListener('click', () => askAgent(state.drawerAskPrompt));
  $('btn-drawer-cherrypick').addEventListener('click', () =>
    withActionGuard('cherry-pick', $('btn-drawer-cherrypick'), () => {
      if (state.drawerCherryPickHash) {
        return runWriteAction('/api/cherry-pick', { hash: state.drawerCherryPickHash }, `Cherry-pick ${state.drawerCherryPickHash.slice(0, 7)} 完成`);
      }
    })
  );

  window.addEventListener('focus', () => {
    if (state.activeRepoRoot) loadActiveRepoAll({ resetGraph: false, updateBaseline: false });
  });
}

async function init() {
  state.extraRoots = loadExtraRoots();
  state.workspaceUris = await resolveAllWorkspaceUris();

  const s = getSidecar();
  if (s && typeof s.onWorkspaceChange === 'function') {
    s.onWorkspaceChange(async (newUris) => {
      if (Array.isArray(newUris)) {
        state.workspaceUris = newUris;
        await discoverAndSelectRepos(false);
      }
    });
  }

  wireEvents();
  initResizer();
  await discoverAndSelectRepos(false);
  startPolling();
}

init();
