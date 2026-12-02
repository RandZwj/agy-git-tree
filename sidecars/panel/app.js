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
  close: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  folder: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>`,
  checklist: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>`,
};

const LEGACY_EXTRA_ROOTS_KEY = 'git-tree:extra-roots:v1';
const EXTRA_ROOTS_SCOPED_KEY = 'git-tree:extra-roots:v2';
const SELECTED_REPO_PREFIX = 'git-tree:selected-repo:';
const LAST_BROWSE_DIR_KEY = 'git-tree:last-browse-dir:v1';

const state = {
  conversationId: 'default',
  workspaceUris: [],
  hasLiveSidecarUris: false,
  liveWorkspaceUris: null,
  lastWorkspaceSig: '',
  extraRootsScopeKey: '',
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
  dirPicker: {
    open: false,
    currentPath: '/',
    parentPath: null,
    rootPath: '/',
    homePath: '',
    isGitRepo: false,
    showHidden: false,
    filter: '',
    entries: [],
    loading: false,
    requestSeq: 0,
  },
  branchCreate: {
    suggestions: [],
    activeIndex: -1,
    open: false,
  },
  branchUi: {
    repoRoot: null,
    batchMode: false,
    selected: new Set(),
    lastClicked: null,
    localFilter: '',
    remoteFilter: '',
    lastBatchResult: null,
  },
};

// Action debounce & in-flight guard
const actionInFlight = new Set();
const actionLastFinished = new Map();

// IME composition guard (prevents Chinese/Japanese IME confirm Enter/Esc from triggering actions)
let imeComposing = false;
let lastCompositionEndAt = 0;

function isImeKeyEvent(e) {
  if (e.isComposing || e.keyCode === 229 || imeComposing) return true;
  if (e.key === 'Enter' && performance.now() - lastCompositionEndAt < 120) return true;
  return false;
}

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
  let res;
  if (s && typeof s.fetch === 'function') {
    res = await s.fetch(path, {
      method: 'POST',
      body: JSON.stringify(body || {}),
    });
  } else {
    const token = new URLSearchParams(window.location.search).get('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['X-Sidecar-Token'] = token;
    res = await fetch(path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body || {}),
    });
  }
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { ok: false, status: res.status, error: text.trim() || `HTTP ${res.status}` };
  }
}

function normalizePathComparable(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('file://')) {
    try {
      s = decodeURIComponent(s.replace(/^file:\/\//i, ''));
    } catch {
      s = s.replace(/^file:\/\//i, '');
    }
  }
  while (s.length > 1 && s.endsWith('/')) {
    s = s.slice(0, -1);
  }
  return s;
}

function isSameOrInsidePath(childPath, parentPath) {
  const child = normalizePathComparable(childPath);
  const parent = normalizePathComparable(parentPath);
  if (!child || !parent) return false;
  return child === parent || child.startsWith(`${parent}/`);
}

function getCurrentConversationId() {
  const s = getSidecar();
  return (
    s?.conversationId ||
    new URLSearchParams(window.location.search).get('conversationId') ||
    'default'
  );
}

function getExtraRootsScopeKey(convId, nativeUris = []) {
  const normalized = Array.from(
    new Set(
      (Array.isArray(nativeUris) ? nativeUris : [])
        .map((u) => normalizePathComparable(u))
        .filter(Boolean)
    )
  ).sort();
  if (normalized.length > 0) {
    return `ws:${normalized.join('|')}`;
  }
  return `conv:${convId || 'default'}`;
}

function migrateLegacyExtraRoots() {
  try {
    if (localStorage.getItem(LEGACY_EXTRA_ROOTS_KEY) !== null) {
      localStorage.removeItem(LEGACY_EXTRA_ROOTS_KEY);
    }
  } catch {}
}

function readScopedExtraRootsMap() {
  try {
    const raw = localStorage.getItem(EXTRA_ROOTS_SCOPED_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function loadExtraRoots(scopeKey = state.extraRootsScopeKey) {
  if (!scopeKey) return [];
  const map = readScopedExtraRootsMap();
  const list = map[scopeKey];
  return Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x.trim()) : [];
}

function saveExtraRoots(list, scopeKey = state.extraRootsScopeKey) {
  if (!scopeKey) return;
  try {
    const map = readScopedExtraRootsMap();
    const cleaned = Array.from(
      new Set((Array.isArray(list) ? list : []).map((x) => String(x || '').trim()).filter(Boolean))
    );
    if (cleaned.length === 0) {
      delete map[scopeKey];
    } else {
      map[scopeKey] = cleaned;
    }
    localStorage.setItem(EXTRA_ROOTS_SCOPED_KEY, JSON.stringify(map));
  } catch {}
}

function getLastBrowseDir() {
  try {
    return String(localStorage.getItem(LAST_BROWSE_DIR_KEY) || '').trim();
  } catch {
    return '';
  }
}

function setLastBrowseDir(dirPath) {
  const cleaned = String(dirPath || '').trim();
  if (!cleaned) return;
  try {
    localStorage.setItem(LAST_BROWSE_DIR_KEY, cleaned);
  } catch {}
}

async function fetchLiveSidecarUris(timeoutMs = 1500) {
  const s = getSidecar();
  if (!s || typeof s.getWorkspaceUris !== 'function') {
    return { ok: false, uris: [] };
  }
  try {
    const sidecarUris = await Promise.race([
      s.getWorkspaceUris(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]);
    if (Array.isArray(sidecarUris)) {
      const cleaned = Array.from(new Set(sidecarUris.filter((u) => typeof u === 'string' && u.trim())));
      return { ok: true, uris: cleaned };
    }
  } catch {}
  return { ok: false, uris: [] };
}

async function fetchConversationMetadataUris(convId) {
  const uris = new Set();
  if (!convId || convId === 'default') return [];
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
  return Array.from(uris);
}

async function resolveAllWorkspaceUris() {
  const prevConvId = state.conversationId;
  const convId = getCurrentConversationId();
  if (prevConvId && convId !== prevConvId) {
    state.hasLiveSidecarUris = false;
    state.liveWorkspaceUris = null;
  }
  state.conversationId = convId;

  // Prefer live host workspace URIs; never union stale creation-time conversation metadata on top of live URIs
  const live = await fetchLiveSidecarUris(1500);
  if (live.ok) {
    if (live.uris.length > 0) {
      state.hasLiveSidecarUris = true;
      state.liveWorkspaceUris = live.uris;
      return live.uris;
    }
    if (state.hasLiveSidecarUris) {
      state.liveWorkspaceUris = [];
      return [];
    }
  } else if (Array.isArray(state.liveWorkspaceUris)) {
    return state.liveWorkspaceUris;
  }

  return fetchConversationMetadataUris(convId);
}

function isRepoExtra(repo) {
  if (!repo) return false;
  if (typeof repo.isExtra === 'boolean') return repo.isExtra;
  // Zero-restart fallback when backend doesn't return isExtra yet
  const inNative = (state.workspaceUris || []).some((u) => isSameOrInsidePath(repo.repoRoot, u));
  if (inNative) return false;
  return (state.extraRoots || []).some((er) => isSameOrInsidePath(repo.repoRoot, er));
}

async function removeExtraRepo(repoRoot, sourceExtraRoot = '', name = '') {
  const scopeKey = state.extraRootsScopeKey;
  const prevList = loadExtraRoots(scopeKey);
  const nextList = prevList.filter((item) => {
    if (item === repoRoot || (sourceExtraRoot && item === sourceExtraRoot)) return false;
    if (isSameOrInsidePath(repoRoot, item)) return false;
    if (sourceExtraRoot && normalizePathComparable(item) === normalizePathComparable(sourceExtraRoot)) return false;
    return true;
  });
  saveExtraRoots(nextList, scopeKey);
  migrateLegacyExtraRoots();
  state.extraRoots = loadExtraRoots(scopeKey);
  if (state.activeRepoRoot === repoRoot) {
    state.activeRepoRoot = null;
  }
  await syncWorkspacesAndRepos({ forcePreserveSelection: true });
  showToast(`已移除挂载仓库: ${name || repoRoot}`);
}

async function syncWorkspacesAndRepos({ forcePreserveSelection = true } = {}) {
  const uris = await resolveAllWorkspaceUris();
  const scopeKey = getExtraRootsScopeKey(state.conversationId, uris);
  state.workspaceUris = uris;
  state.extraRootsScopeKey = scopeKey;
  state.extraRoots = loadExtraRoots(scopeKey);
  state.lastWorkspaceSig = `${state.conversationId}::${uris.map(normalizePathComparable).sort().join('|')}::${state.extraRoots.join('|')}`;
  await discoverAndSelectRepos(forcePreserveSelection);
}

async function checkWorkspaceChanges() {
  if (document.hidden) return false;
  try {
    const convId = getCurrentConversationId();
    const live = await fetchLiveSidecarUris(1000);
    let uris = null;
    if (live.ok && (live.uris.length > 0 || state.hasLiveSidecarUris)) {
      uris = live.uris;
    }
    if (uris === null && convId !== state.conversationId) {
      await syncWorkspacesAndRepos({ forcePreserveSelection: false });
      return true;
    }
    if (uris !== null) {
      const scopeKey = getExtraRootsScopeKey(convId, uris);
      const extras = loadExtraRoots(scopeKey);
      const sig = `${convId}::${uris.map(normalizePathComparable).sort().join('|')}::${extras.join('|')}`;
      if (sig !== state.lastWorkspaceSig) {
        state.hasLiveSidecarUris = true;
        state.liveWorkspaceUris = uris;
        await syncWorkspacesAndRepos({ forcePreserveSelection: true });
        return true;
      }
    }
  } catch {}
  return false;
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
    const modal = $('confirm-modal');
    $('confirm-title').textContent = title;
    $('confirm-body').innerHTML = html;
    const okBtn = $('btn-confirm-ok');
    const cancelBtn = $('btn-confirm-cancel');
    okBtn.textContent = confirmLabel;
    okBtn.classList.toggle('btn-danger', danger);
    okBtn.classList.toggle('btn-primary', !danger);
    modal.hidden = false;

    const onKeyDown = (e) => {
      if (isImeKeyEvent(e)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup(false);
      }
    };
    const onOverlayClick = (e) => {
      if (e.target === modal) cleanup(false);
    };

    const cleanup = (val) => {
      modal.hidden = true;
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      modal.removeEventListener('click', onOverlayClick);
      document.removeEventListener('keydown', onKeyDown);
      resolve(val);
    };
    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
    modal.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onKeyDown);
  });
}

function confirmBatchDeleteModal({ branchObjs, forceOnly = false }) {
  return new Promise((resolve) => {
    const modal = $('confirm-modal');
    const count = branchObjs.length;
    const hasMergedMeta = branchObjs.some((b) => typeof b.merged === 'boolean');
    const unmergedCount = hasMergedMeta ? branchObjs.filter((b) => b.merged === false).length : 0;

    const listHtml = branchObjs
      .map((b) => {
        const tags = [];
        if (isBranchUpstreamGone(b)) tags.push('<span class="badge badge-gone">远端已删</span>');
        if (b.merged === true) tags.push('<span class="badge badge-merged">已合并</span>');
        else if (b.merged === false) tags.push('<span class="badge badge-unmerged">未合并</span>');
        return `<div class="confirm-branch-item">
          <span class="confirm-branch-name" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</span>
          <span class="confirm-branch-tags">${tags.join('')}</span>
        </div>`;
      })
      .join('');

    const title = forceOnly
      ? `确认强制删除 ${count} 个未合并分支`
      : `确认删除 ${count} 个本地分支`;

    const leadHtml = forceOnly
      ? `<div class="confirm-warn-box">以下分支包含未合并提交。使用 <code>git branch -D</code> 强制删除后，相关未合并提交将不再被分支引用。</div>`
      : `<div class="confirm-lead">默认使用安全删除 (<code>git branch -d</code>)，未合并分支会被安全保留。</div>`;

    const forceOptHtml =
      !forceOnly && unmergedCount > 0
        ? `<label class="confirm-force-opt">
            <input type="checkbox" id="confirm-force-check" />
            <span>同时强制删除其中 ${unmergedCount} 个未合并分支 (<code>git branch -D</code>，未合并提交可能丢失)</span>
          </label>`
        : '';

    $('confirm-title').textContent = title;
    $('confirm-body').innerHTML = `${leadHtml}<div class="confirm-branch-list">${listHtml}</div>${forceOptHtml}`;

    const okBtn = $('btn-confirm-ok');
    const cancelBtn = $('btn-confirm-cancel');
    const forceCheck = $('confirm-force-check');

    const syncOkLabel = () => {
      const isForce = forceOnly || Boolean(forceCheck?.checked);
      okBtn.textContent = isForce ? `强制删除 (${count})` : `安全删除 (${count})`;
      okBtn.classList.add('btn-danger');
      okBtn.classList.remove('btn-primary');
    };
    syncOkLabel();
    if (forceCheck) {
      forceCheck.addEventListener('change', syncOkLabel);
    }

    modal.hidden = false;

    const onKeyDown = (e) => {
      if (isImeKeyEvent(e)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup({ confirmed: false, force: false });
      }
    };
    const onOverlayClick = (e) => {
      if (e.target === modal) cleanup({ confirmed: false, force: false });
    };

    const cleanup = (result) => {
      modal.hidden = true;
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      modal.removeEventListener('click', onOverlayClick);
      document.removeEventListener('keydown', onKeyDown);
      resolve(result);
    };

    okBtn.onclick = () =>
      cleanup({
        confirmed: true,
        force: forceOnly || Boolean(forceCheck?.checked),
      });
    cancelBtn.onclick = () => cleanup({ confirmed: false, force: false });
    modal.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onKeyDown);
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
  const hasExtra = repos.some(isRepoExtra);
  const showList = repos.length >= 2 || hasExtra;
  $('repo-list-section').hidden = !showList;
  $('btn-fetch-all').hidden = repos.length < 2;
  if (!showList) return;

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
      const extra = isRepoExtra(r);
      const extraTag = extra ? `<span class="repo-extra-tag">挂载</span>` : '';
      const removeBtn = extra
        ? `<button class="icon-btn-xs repo-tile-remove" data-remove-root="${escapeHtml(r.repoRoot)}" data-remove-src="${escapeHtml(r.sourceExtraRoot || '')}" data-remove-name="${escapeHtml(r.name)}" title="从当前工作区移除挂载仓库">${ICONS.close}</button>`
        : '';
      return `
        <div class="repo-tile ${activeCls}" data-root="${escapeHtml(r.repoRoot)}" title="${escapeHtml(r.repoRoot)}">
          <div class="repo-tile-left">
            <span class="repo-tile-name">${escapeHtml(r.name)}</span>
            ${extraTag}
            <span class="repo-tile-branch">${escapeHtml(r.branch)}</span>
          </div>
          <div class="repo-tile-right">
            ${buildSyncBadgesHtml(r, isDrifted)}
            <button class="icon-btn-xs repo-tile-fetch" data-fetch-root="${escapeHtml(r.repoRoot)}" title="拉取此仓库远端 (git fetch)">
              ${ICONS.refresh}
            </button>
            ${removeBtn}
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.repo-tile').forEach((tile) => {
    tile.addEventListener('click', async (e) => {
      if (e.target.closest('.repo-tile-fetch') || e.target.closest('.repo-tile-remove')) return;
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

  container.querySelectorAll('.repo-tile-remove').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const root = btn.dataset.removeRoot;
      const src = btn.dataset.removeSrc || '';
      const name = btn.dataset.removeName || '';
      withActionGuard(`remove:${root}`, btn, () => removeExtraRepo(root, src, name));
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
// Branch Create Modal & Start-Point Fuzzy Search
// ---------------------------------------------------------------------------
function fuzzyMatchBranch(query, text) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;
  const raw = String(text || '');
  const t = raw.toLowerCase();
  if (!t) return null;

  if (t === q) {
    return {
      score: 1000,
      indices: Array.from({ length: raw.length }, (_, i) => i),
    };
  }

  const subIdx = t.indexOf(q);
  if (subIdx !== -1) {
    const indices = Array.from({ length: q.length }, (_, i) => subIdx + i);
    const isPrefix = subIdx === 0;
    const isBoundary = isPrefix || /[\/\-_.\s]/.test(t[subIdx - 1]);
    const score = (isPrefix ? 800 : 600) + (isBoundary ? 50 : 0) - subIdx * 2 - (t.length - q.length) * 0.25;
    return { score, indices };
  }

  // 有序字符模糊匹配（支持缩写/跨分隔符匹配，如 om -> origin/main）
  const indices = [];
  let qi = 0;
  let score = 200;
  let prevMatch = -2;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      indices.push(ti);
      if (ti === prevMatch + 1) {
        score += 18;
      } else if (ti === 0 || /[\/\-_.\s]/.test(t[ti - 1])) {
        score += 14;
      } else {
        score += 2;
      }
      prevMatch = ti;
      qi += 1;
    }
  }
  if (qi !== q.length) return null;

  const span = indices[indices.length - 1] - indices[0] + 1;
  score -= (span - q.length) * 1.2;
  score -= (t.length - q.length) * 0.2;
  return { score, indices };
}

function highlightMatchedText(text, indices) {
  const raw = String(text || '');
  if (!indices || indices.length === 0) return escapeHtml(raw);
  const idxSet = new Set(indices);
  let out = '';
  let i = 0;
  while (i < raw.length) {
    const matched = idxSet.has(i);
    let j = i + 1;
    while (j < raw.length && idxSet.has(j) === matched) j += 1;
    const chunk = escapeHtml(raw.slice(i, j));
    out += matched ? `<span class="branch-suggest-hl">${chunk}</span>` : chunk;
    i = j;
  }
  return out;
}

function searchBranchStartCandidates(query, maxItems = 30) {
  const q = String(query || '').trim();
  if (!q) return [];

  const all = [
    ...(state.branches?.local || []).map((b, order) => ({ ...b, kind: 'local', order })),
    ...(state.branches?.remote || []).map((b, order) => ({ ...b, kind: 'remote', order })),
  ];

  const matched = [];
  for (const item of all) {
    const res = fuzzyMatchBranch(q, item.name);
    if (!res) continue;
    matched.push({
      ...item,
      score: res.score,
      indices: res.indices,
    });
  }

  // 后端 getBranches 已按 --sort=-committerdate（更新时间倒序）分别返回 local 与 remote，
  // 匹配后严格保持「本地分支（更新时间倒序）→ 远程分支（更新时间倒序）」顺序
  matched.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'local' ? -1 : 1;
    return a.order - b.order;
  });

  return matched.slice(0, maxItems);
}

function ensureBranchModalDom() {
  const modal = $('branch-modal');
  const box = modal?.querySelector('.modal-box');
  if (box && !box.classList.contains('modal-branch')) {
    box.classList.add('modal-branch');
  }
  const startInput = $('new-branch-start');
  if (startInput && !$('branch-start-suggestions')) {
    const combo = document.createElement('div');
    combo.className = 'branch-start-combo';
    startInput.parentNode?.insertBefore(combo, startInput);
    combo.appendChild(startInput);
    const list = document.createElement('div');
    list.id = 'branch-start-suggestions';
    list.className = 'branch-start-suggestions';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    combo.appendChild(list);
  }
}

function hideBranchStartSuggestions() {
  state.branchCreate.suggestions = [];
  state.branchCreate.activeIndex = -1;
  state.branchCreate.open = false;
  const listEl = $('branch-start-suggestions');
  if (listEl) {
    listEl.hidden = true;
    listEl.innerHTML = '';
  }
}

function selectBranchStartSuggestion(name) {
  const input = $('new-branch-start');
  if (input) input.value = name;
  hideBranchStartSuggestions();
}

function updateBranchStartActiveItem() {
  const listEl = $('branch-start-suggestions');
  if (!listEl) return;
  const items = listEl.querySelectorAll('.branch-suggest-item');
  items.forEach((el, idx) => {
    const active = idx === state.branchCreate.activeIndex;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-selected', active ? 'true' : 'false');
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

function renderBranchStartSuggestions(query) {
  ensureBranchModalDom();
  const listEl = $('branch-start-suggestions');
  if (!listEl) return;

  const q = String(query || '').trim();
  if (!q) {
    hideBranchStartSuggestions();
    return;
  }

  const matches = searchBranchStartCandidates(q);
  state.branchCreate.suggestions = matches;
  state.branchCreate.open = true;

  if (matches.length === 0) {
    state.branchCreate.activeIndex = -1;
    listEl.innerHTML = `<div class="branch-suggest-empty">无匹配分支，将直接按输入的 Ref / Commit 创建</div>`;
    listEl.hidden = false;
    return;
  }

  state.branchCreate.activeIndex = 0;
  listEl.innerHTML = matches
    .map((m, idx) => {
      const meta = [m.hash, m.relDate, m.subject].filter(Boolean).join(' · ');
      const tagLabel = m.kind === 'local' ? (m.current ? '当前' : '本地') : '远程';
      const tagClass = m.kind === 'local' ? 'is-local' : 'is-remote';
      return `
        <div class="branch-suggest-item${idx === 0 ? ' is-active' : ''}" role="option" aria-selected="${idx === 0 ? 'true' : 'false'}" data-idx="${idx}" data-branch="${escapeHtml(m.name)}" title="${escapeHtml(m.name)}">
          <div class="branch-suggest-main">
            <div class="branch-suggest-name">${highlightMatchedText(m.name, m.indices)}</div>
            ${meta ? `<div class="branch-suggest-meta">${escapeHtml(meta)}</div>` : ''}
          </div>
          <span class="branch-suggest-tag ${tagClass}">${tagLabel}</span>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('.branch-suggest-item').forEach((item) => {
    item.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const br = item.dataset.branch || '';
      if (br) selectBranchStartSuggestion(br);
    });
    item.addEventListener('mouseenter', () => {
      const idx = Number(item.dataset.idx);
      if (Number.isInteger(idx) && idx !== state.branchCreate.activeIndex) {
        state.branchCreate.activeIndex = idx;
        updateBranchStartActiveItem();
      }
    });
  });

  listEl.hidden = false;
}

function closeBranchCreateModal() {
  hideBranchStartSuggestions();
  const modal = $('branch-modal');
  if (modal) modal.hidden = true;
}

function openBranchCreateModal(presetStartPoint = '') {
  ensureBranchModalDom();
  const nameInput = $('new-branch-name');
  const startInput = $('new-branch-start');
  const modal = $('branch-modal');
  if (nameInput) nameInput.value = '';
  if (startInput) startInput.value = presetStartPoint || '';
  hideBranchStartSuggestions();
  if (modal) modal.hidden = false;
  nameInput?.focus();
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

function resetBranchUi(repoRoot = state.activeRepoRoot) {
  state.branchUi = {
    repoRoot,
    batchMode: false,
    selected: new Set(),
    lastClicked: null,
    localFilter: '',
    remoteFilter: '',
    lastBatchResult: null,
  };
}

function isBranchDeletable(b) {
  return Boolean(b && !b.current && !b.inOtherWorktree);
}

function isBranchUpstreamGone(b) {
  return Boolean(b && (b.upstreamGone || /\bgone\b/i.test(b.track || '')));
}

function classifyClientDeleteError(msg) {
  if (/not fully merged/i.test(msg)) return 'unmerged';
  if (/used by worktree|checked out at/i.test(msg)) return 'worktree';
  if (/not found/i.test(msg)) return 'not_found';
  return 'other';
}

function isEndpointNotFound(res) {
  return Boolean(res && (res.status === 404 || /^not found$/i.test(String(res.error || '').trim())));
}

function formatBranchDeleteReason(item) {
  if (item.reason === 'unmerged') return '包含未合并提交 (-d 已阻止)';
  if (item.reason === 'worktree') return '已在其他 Worktree 检出';
  if (item.reason === 'current') return '当前所在分支';
  if (item.reason === 'not_found') return '分支不存在';
  return item.error || '删除失败';
}

function applyBranchMutationResult(res) {
  if (res.summary) {
    state.summary = res.summary;
    updateRepoDrift(res.summary, { updateBaseline: true });
    const idx = state.repos.findIndex((r) => r.repoRoot === state.activeRepoRoot);
    if (idx !== -1) state.repos[idx] = { ...state.repos[idx], ...res.summary };
  }
  if (res.branches) {
    state.branches = res.branches;
  }
  renderHeader();
  renderBranchFilterOptions();
  renderWorktreesAndBranches();
  loadGraph({ reset: true });
  loadChanges();
}

async function executeBatchDelete(branchNames, { force = false } = {}) {
  if (!state.activeRepoRoot || !branchNames || branchNames.length === 0) return null;
  let res = await fetchApi('/api/delete-branches', {
    repoRoot: state.activeRepoRoot,
    branches: branchNames,
    force,
  });

  let usedFallback = false;
  if (!res.ok && isEndpointNotFound(res)) {
    // Running sidecar backend predates /api/delete-branches; gracefully fall back for safe delete (-d)
    if (force) {
      showToast('批量强制删除接口未就绪，请先关闭再开启 git-tree 插件（或重启 Antigravity）以刷新后端进程');
      return res;
    }
    usedFallback = true;
    const deleted = [];
    const failed = [];
    for (const br of branchNames) {
      const single = await fetchApi('/api/delete-branch', {
        repoRoot: state.activeRepoRoot,
        branch: br,
      });
      if (single?.ok) {
        deleted.push(br);
      } else {
        const errMsg = String(single?.error || '删除失败');
        failed.push({
          branch: br,
          reason: classifyClientDeleteError(errMsg),
          error: errMsg,
        });
      }
    }
    res = { ok: true, force: false, deleted, failed };
  } else if (!res.ok) {
    showToast(`批量删除失败: ${res.error || '未知错误'}`);
    return res;
  }

  const deleted = Array.isArray(res.deleted) ? res.deleted : [];
  const failed = Array.isArray(res.failed) ? res.failed : [];
  const ui = state.branchUi;

  for (const name of deleted) {
    ui.selected.delete(name);
  }

  if (failed.length > 0) {
    ui.selected = new Set(
      failed
        .filter((f) => f.reason === 'unmerged' || f.reason === 'other')
        .map((f) => f.branch)
    );
    ui.lastBatchResult = { deleted, failed, force: Boolean(res.force) };
  } else {
    ui.selected.clear();
    ui.lastBatchResult = null;
  }
  ui.lastClicked = null;

  if (failed.length === 0) {
    showToast(`已${force ? '强制' : ''}删除 ${deleted.length} 个本地分支`);
  } else if (deleted.length > 0) {
    showToast(`已删除 ${deleted.length} 个分支，${failed.length} 个未能删除`);
  } else {
    showToast(`未能删除所选的 ${failed.length} 个分支`);
  }

  if (usedFallback) {
    await loadActiveRepoAll({ resetGraph: true, updateBaseline: true });
  } else {
    applyBranchMutationResult(res);
  }
  return res;
}

async function handleSingleDeleteBranch(br) {
  const ok = await confirmModal({
    title: '确认安全删除本地分支',
    html: `确定使用 <code>git branch -d</code> 删除分支 <b>${escapeHtml(br)}</b> 吗？（若包含未合并提交会被安全阻止）`,
    confirmLabel: '删除分支',
  });
  if (!ok) return;

  const res = await fetchApi('/api/delete-branch', {
    repoRoot: state.activeRepoRoot,
    branch: br,
    force: false,
  });
  if (res.ok) {
    showToast(`已删除分支 ${br}`);
    await loadActiveRepoAll({ resetGraph: true, updateBaseline: true });
    return;
  }

  const errMsg = String(res.error || '');
  if (/not fully merged/i.test(errMsg)) {
    const forceOk = await confirmModal({
      title: '分支包含未合并提交',
      html: `分支 <b>${escapeHtml(br)}</b> 包含未合并提交，安全删除 (<code>git branch -d</code>) 已被阻止。<br><br>确定改用 <code>git branch -D</code> 强制删除吗？`,
      confirmLabel: '强制删除 (-D)',
      danger: true,
    });
    if (forceOk) {
      await runWriteAction('/api/delete-branch', { branch: br, force: true }, `已强制删除分支 ${br}`);
    }
    return;
  }

  showToast(`操作失败: ${errMsg || '未知错误'}`);
}

function renderWorktreesAndBranches() {
  const el = $('worktrees-container');
  const viewport = $('main-viewport');
  const prevScrollTop = viewport ? viewport.scrollTop : 0;

  // Preserve search input focus/caret across background refreshes
  const activeId = document.activeElement?.id || '';
  const activeSelStart =
    activeId === 'local-branch-filter' || activeId === 'remote-branch-filter'
      ? document.activeElement.selectionStart
      : null;
  const activeSelEnd =
    activeId === 'local-branch-filter' || activeId === 'remote-branch-filter'
      ? document.activeElement.selectionEnd
      : null;

  if (state.branchUi.repoRoot !== state.activeRepoRoot) {
    resetBranchUi(state.activeRepoRoot);
  }
  const ui = state.branchUi;

  const localBranches = state.branches?.local || [];
  const remoteBranches = state.branches?.remote || [];
  const localMap = new Map(localBranches.map((b) => [b.name, b]));
  const deletableLocal = localBranches.filter(isBranchDeletable);
  const deletableNameSet = new Set(deletableLocal.map((b) => b.name));

  // Prune selections that no longer exist or are no longer deletable
  for (const name of Array.from(ui.selected)) {
    if (!deletableNameSet.has(name)) ui.selected.delete(name);
  }
  if (ui.batchMode && deletableLocal.length === 0) {
    ui.batchMode = false;
    ui.selected.clear();
  }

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

  const getFilteredLocal = () => {
    const q = ui.localFilter.trim().toLowerCase();
    return q ? localBranches.filter((b) => b.name.toLowerCase().includes(q)) : localBranches;
  };

  const getFilteredRemote = () => {
    const q = ui.remoteFilter.trim().toLowerCase();
    return q ? remoteBranches.filter((b) => b.name.toLowerCase().includes(q)) : remoteBranches;
  };

  const renderLocalRows = (items) => {
    if (!items.length) {
      return `<div class="empty-desc">${ui.localFilter.trim() ? '无匹配本地分支' : '暂无本地分支'}</div>`;
    }
    return items
      .map((b) => {
        const deletable = isBranchDeletable(b);
        const checked = deletable && ui.selected.has(b.name);
        if (ui.batchMode) {
          const tags = [];
          if (b.current) tags.push('<span class="ref-badge ref-head">当前</span>');
          if (b.inOtherWorktree) {
            tags.push(
              `<span class="badge badge-warn" title="已在 Worktree 检出: ${escapeHtml(b.worktreePath || '')}">Worktree 占用</span>`
            );
          }
          if (isBranchUpstreamGone(b)) tags.push('<span class="badge badge-gone">远端已删</span>');
          if (deletable && typeof b.merged === 'boolean') {
            tags.push(
              b.merged
                ? '<span class="badge badge-merged">已合并</span>'
                : '<span class="badge badge-unmerged">未合并</span>'
            );
          }
          return `
          <div class="br-item is-batch-row${deletable ? ' is-selectable' : ' is-protected'}${checked ? ' is-selected' : ''}" data-branch="${escapeHtml(b.name)}" data-deletable="${deletable ? '1' : '0'}" role="checkbox" aria-checked="${checked ? 'true' : 'false'}" aria-disabled="${deletable ? 'false' : 'true'}">
            <input type="checkbox" class="br-checkbox" tabindex="-1" ${checked ? 'checked' : ''} ${deletable ? '' : 'disabled'} />
            <div class="br-info">
              <div class="br-name">
                ${b.current ? ICONS.star : ''}
                <span class="br-name-text" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</span>
                ${tags.join('')}
              </div>
              <div class="br-meta">${escapeHtml(b.hash)} · ${escapeHtml(b.relDate)} · ${escapeHtml(b.subject)}</div>
            </div>
          </div>`;
        }

        return `
        <div class="br-item">
          <div class="br-info">
            <div class="br-name">
              ${b.current ? ICONS.star : ''}
              <span class="br-name-text" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</span>
              ${b.track ? `<span class="badge badge-neutral">${escapeHtml(b.track)}</span>` : ''}
              ${b.inOtherWorktree ? `<span class="badge badge-warn" title="已在 Worktree 检出: ${escapeHtml(b.worktreePath || '')}">Worktree</span>` : ''}
            </div>
            <div class="br-meta">${escapeHtml(b.hash)} · ${escapeHtml(b.relDate)} · ${escapeHtml(b.subject)}</div>
          </div>
          <div class="br-actions">
            ${
              !b.current
                ? `<button class="btn btn-xs act-switch-br" data-branch="${escapeHtml(b.name)}">切换</button>
                   <button class="btn btn-xs act-create-from-br" data-branch="${escapeHtml(b.name)}" title="基于 ${escapeHtml(b.name)} 新建并切换分支">新建</button>
                   <button class="btn btn-xs act-merge-br" data-branch="${escapeHtml(b.name)}">合并</button>
                   <button class="btn btn-xs btn-danger-outline act-del-br" data-branch="${escapeHtml(b.name)}" ${b.inOtherWorktree ? 'disabled title="该分支已在其他 Worktree 中检出，无法删除"' : 'title="安全删除 (git branch -d)"'}>删</button>`
                : `<button class="btn btn-xs act-create-from-br" data-branch="${escapeHtml(b.name)}" title="基于当前分支 ${escapeHtml(b.name)} 新建并切换分支">新建</button>`
            }
          </div>
        </div>`;
      })
      .join('');
  };

  const renderBatchBarHtml = (visibleItems) => {
    if (!ui.batchMode) return '';
    const visibleDeletable = visibleItems.filter(isBranchDeletable);
    const visibleMerged = visibleDeletable.filter((b) => b.merged === true);
    const visibleGone = visibleDeletable.filter((b) => isBranchUpstreamGone(b));
    const allVisibleSelected =
      visibleDeletable.length > 0 && visibleDeletable.every((b) => ui.selected.has(b.name));
    const selectedCount = ui.selected.size;

    return `
      <div class="batch-bar-left">
        <button id="btn-batch-select-all" class="btn btn-xs" ${visibleDeletable.length === 0 ? 'disabled' : ''}>${
          allVisibleSelected ? '取消全选' : `全选 (${visibleDeletable.length})`
        }</button>
        ${
          visibleMerged.length > 0
            ? `<button id="btn-batch-select-merged" class="btn btn-xs" title="选中当前列表中已合并到 HEAD 的分支">已合并 (${visibleMerged.length})</button>`
            : ''
        }
        ${
          visibleGone.length > 0
            ? `<button id="btn-batch-select-gone" class="btn btn-xs" title="选中上游远程分支已删除的本地分支">远端已删 (${visibleGone.length})</button>`
            : ''
        }
        ${selectedCount > 0 ? `<button id="btn-batch-clear" class="btn btn-xs">清空</button>` : ''}
      </div>
      <div class="batch-bar-right">
        <span class="batch-selected-hint">${selectedCount > 0 ? `已选 ${selectedCount} 个` : '支持 Shift 连选'}</span>
        <button id="btn-batch-delete-run" class="btn btn-xs btn-danger" ${selectedCount === 0 ? 'disabled' : ''}>删除选中${selectedCount > 0 ? ` (${selectedCount})` : ''}</button>
      </div>
    `;
  };

  const renderBatchResultBannerHtml = () => {
    const r = ui.lastBatchResult;
    if (!r || !r.failed || r.failed.length === 0) return '';
    const unmergedFailed = r.failed.filter((f) => f.reason === 'unmerged');
    const summaryText =
      r.deleted.length > 0
        ? `已删除 ${r.deleted.length} 个分支，${r.failed.length} 个未能删除：`
        : `所选 ${r.failed.length} 个分支未能删除：`;
    const itemsHtml = r.failed
      .map(
        (f) => `<div class="batch-result-item">
          <span class="batch-result-br">${escapeHtml(f.branch)}</span>
          <span class="batch-result-reason">${escapeHtml(formatBranchDeleteReason(f))}</span>
        </div>`
      )
      .join('');

    return `
      <div class="batch-result-banner" id="batch-result-banner">
        <div class="batch-result-header">
          <span class="batch-result-title">${escapeHtml(summaryText)}</span>
          <button id="btn-dismiss-batch-result" class="icon-btn-xs" title="关闭提示">${ICONS.close}</button>
        </div>
        <div class="batch-result-list">${itemsHtml}</div>
        ${
          unmergedFailed.length > 0
            ? `<div class="batch-result-actions">
                <button id="btn-retry-force-delete" class="btn btn-xs btn-danger">强制删除 ${unmergedFailed.length} 个未合并分支 (-D)</button>
              </div>`
            : ''
        }
      </div>
    `;
  };

  const renderRemoteRows = (items) => {
    if (!items.length) {
      return `<div class="empty-desc">${ui.remoteFilter.trim() ? '无匹配远程分支' : '暂无远程分支'}</div>`;
    }
    return items
      .map(
        (b) => `
        <div class="br-item">
          <div class="br-info">
            <div class="br-name">
              <span class="br-name-text" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</span>
            </div>
            <div class="br-meta">${escapeHtml(b.hash)} · ${escapeHtml(b.relDate)} · ${escapeHtml(b.subject)}</div>
          </div>
          <div class="br-actions">
            <button class="btn btn-xs act-switch-br" data-branch="${escapeHtml(b.name)}" title="检出并跟踪远程分支">检出</button>
            <button class="btn btn-xs act-create-from-br" data-branch="${escapeHtml(b.name)}" title="基于 ${escapeHtml(b.name)} 新建并切换分支">新建</button>
            <button class="btn btn-xs act-merge-br" data-branch="${escapeHtml(b.name)}">合并</button>
          </div>
        </div>`
      )
      .join('');
  };

  const initialFilteredLocal = getFilteredLocal();
  const initialFilteredRemote = getFilteredRemote();
  const showLocalSearch = localBranches.length > 5 || ui.batchMode || Boolean(ui.localFilter);

  el.innerHTML = `
    <div class="section-card">
      <div class="section-title">Worktrees (${state.worktrees.length})</div>
      ${wtHtml || '<div class="empty-desc">无额外 Worktree</div>'}
    </div>
    <div class="section-card">
      <div class="section-header-row">
        <div class="section-title">本地分支 (${localBranches.length})</div>
        <div class="section-header-controls">
          ${
            showLocalSearch
              ? `<input type="text" id="local-branch-filter" class="section-search" placeholder="筛选本地分支..." value="${escapeHtml(ui.localFilter)}" autocomplete="off" />`
              : ''
          }
          ${
            deletableLocal.length > 0
              ? `<button id="btn-toggle-batch-delete" class="btn btn-xs${ui.batchMode ? ' btn-primary' : ''}" title="${ui.batchMode ? '退出批量删除模式 (Esc)' : '多选并批量删除本地分支'}">${
                  ui.batchMode ? '完成' : `${ICONS.checklist}<span>批量删除</span>`
                }</button>`
              : ''
          }
        </div>
      </div>
      ${renderBatchResultBannerHtml()}
      <div id="branch-batch-bar" class="branch-batch-bar"${ui.batchMode ? '' : ' hidden'}>${renderBatchBarHtml(initialFilteredLocal)}</div>
      <div id="local-branches-list">${renderLocalRows(initialFilteredLocal)}</div>
    </div>
    <div class="section-card">
      <div class="section-header-row">
        <div class="section-title">远程分支 (${remoteBranches.length})</div>
        ${
          remoteBranches.length > 6 || ui.remoteFilter
            ? `<input type="text" id="remote-branch-filter" class="section-search" placeholder="筛选远程分支..." value="${escapeHtml(ui.remoteFilter)}" autocomplete="off" />`
            : ''
        }
      </div>
      <div id="remote-branches-list">${renderRemoteRows(initialFilteredRemote)}</div>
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

    scopeEl.querySelectorAll('.act-create-from-br').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBranchCreateModal(btn.dataset.branch || '');
      });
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

    scopeEl.querySelectorAll('.act-del-br').forEach((btn) => {
      btn.addEventListener('click', () =>
        withActionGuard(`delbr:${btn.dataset.branch}`, btn, () => handleSingleDeleteBranch(btn.dataset.branch))
      );
    });
  };

  const bindBatchBarEvents = (visibleItems) => {
    const visibleDeletable = visibleItems.filter(isBranchDeletable);

    $('btn-batch-select-all')?.addEventListener('click', () => {
      const allSelected =
        visibleDeletable.length > 0 && visibleDeletable.every((b) => ui.selected.has(b.name));
      if (allSelected) {
        visibleDeletable.forEach((b) => ui.selected.delete(b.name));
      } else {
        visibleDeletable.forEach((b) => ui.selected.add(b.name));
      }
      ui.lastClicked = null;
      updateLocalBranchesView();
    });

    $('btn-batch-select-merged')?.addEventListener('click', () => {
      const merged = visibleDeletable.filter((b) => b.merged === true);
      const allMergedSelected = merged.length > 0 && merged.every((b) => ui.selected.has(b.name));
      if (allMergedSelected) {
        merged.forEach((b) => ui.selected.delete(b.name));
      } else {
        merged.forEach((b) => ui.selected.add(b.name));
      }
      ui.lastClicked = null;
      updateLocalBranchesView();
    });

    $('btn-batch-select-gone')?.addEventListener('click', () => {
      const gone = visibleDeletable.filter((b) => isBranchUpstreamGone(b));
      const allGoneSelected = gone.length > 0 && gone.every((b) => ui.selected.has(b.name));
      if (allGoneSelected) {
        gone.forEach((b) => ui.selected.delete(b.name));
      } else {
        gone.forEach((b) => ui.selected.add(b.name));
      }
      ui.lastClicked = null;
      updateLocalBranchesView();
    });

    $('btn-batch-clear')?.addEventListener('click', () => {
      ui.selected.clear();
      ui.lastClicked = null;
      updateLocalBranchesView();
    });

    $('btn-batch-delete-run')?.addEventListener('click', () => {
      const btn = $('btn-batch-delete-run');
      withActionGuard('batch-del-branches', btn, async () => {
        const selectedNames = localBranches
          .filter((b) => isBranchDeletable(b) && ui.selected.has(b.name))
          .map((b) => b.name);
        if (selectedNames.length === 0) return;
        const branchObjs = selectedNames.map((n) => localMap.get(n)).filter(Boolean);
        const { confirmed, force } = await confirmBatchDeleteModal({ branchObjs, forceOnly: false });
        if (!confirmed) return;
        await executeBatchDelete(selectedNames, { force });
      });
    });
  };

  const bindBatchRowSelection = (listEl, visibleItems) => {
    const visibleDeletableNames = visibleItems.filter(isBranchDeletable).map((b) => b.name);
    listEl.querySelectorAll('.br-item.is-selectable').forEach((row) => {
      row.addEventListener('click', (e) => {
        const br = row.dataset.branch;
        if (!br) return;

        if (e.shiftKey && ui.lastClicked && ui.lastClicked !== br) {
          const idxA = visibleDeletableNames.indexOf(ui.lastClicked);
          const idxB = visibleDeletableNames.indexOf(br);
          if (idxA !== -1 && idxB !== -1) {
            const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
            const shouldSelect = !ui.selected.has(br);
            for (let i = start; i <= end; i += 1) {
              if (shouldSelect) ui.selected.add(visibleDeletableNames[i]);
              else ui.selected.delete(visibleDeletableNames[i]);
            }
            ui.lastClicked = br;
            updateLocalBranchesView();
            return;
          }
        }

        if (ui.selected.has(br)) ui.selected.delete(br);
        else ui.selected.add(br);
        ui.lastClicked = br;
        updateLocalBranchesView();
      });
    });
  };

  const updateLocalBranchesView = () => {
    const visible = getFilteredLocal();
    const listEl = $('local-branches-list');
    const barEl = $('branch-batch-bar');
    if (listEl) {
      listEl.innerHTML = renderLocalRows(visible);
      if (ui.batchMode) bindBatchRowSelection(listEl, visible);
      else bindBranchRowActions(listEl);
    }
    if (barEl && ui.batchMode) {
      barEl.innerHTML = renderBatchBarHtml(visible);
      bindBatchBarEvents(visible);
    }
  };

  $('btn-toggle-batch-delete')?.addEventListener('click', () => {
    ui.batchMode = !ui.batchMode;
    if (!ui.batchMode) {
      ui.selected.clear();
      ui.lastClicked = null;
      ui.lastBatchResult = null;
    }
    renderWorktreesAndBranches();
  });

  $('btn-dismiss-batch-result')?.addEventListener('click', () => {
    ui.lastBatchResult = null;
    renderWorktreesAndBranches();
  });

  $('btn-retry-force-delete')?.addEventListener('click', () => {
    const btn = $('btn-retry-force-delete');
    withActionGuard('batch-force-del-branches', btn, async () => {
      const unmergedNames = (ui.lastBatchResult?.failed || [])
        .filter((f) => f.reason === 'unmerged' && localMap.has(f.branch))
        .map((f) => f.branch);
      if (unmergedNames.length === 0) return;
      const branchObjs = unmergedNames.map((n) => localMap.get(n)).filter(Boolean);
      const { confirmed } = await confirmBatchDeleteModal({ branchObjs, forceOnly: true });
      if (!confirmed) return;
      await executeBatchDelete(unmergedNames, { force: true });
    });
  });

  const localFilterEl = $('local-branch-filter');
  if (localFilterEl) {
    localFilterEl.addEventListener('input', (e) => {
      ui.localFilter = e.target.value;
      updateLocalBranchesView();
    });
  }

  const remoteFilterEl = $('remote-branch-filter');
  if (remoteFilterEl) {
    remoteFilterEl.addEventListener('input', (e) => {
      ui.remoteFilter = e.target.value;
      const listEl = $('remote-branches-list');
      listEl.innerHTML = renderRemoteRows(getFilteredRemote());
      bindBranchRowActions(listEl);
    });
  }

  el.querySelectorAll('.act-switch-wt').forEach((btn) => {
    btn.addEventListener('click', () =>
      withActionGuard(`wt:${btn.dataset.path}`, btn, async () => {
        const p = btn.dataset.path;
        const scopeKey = state.extraRootsScopeKey || getExtraRootsScopeKey(state.conversationId, state.workspaceUris);
        const list = loadExtraRoots(scopeKey);
        if (!list.some((item) => normalizePathComparable(item) === normalizePathComparable(p))) {
          list.push(p);
          saveExtraRoots(list, scopeKey);
        }
        state.extraRoots = loadExtraRoots(scopeKey);
        state.activeRepoRoot = p;
        setRememberedRepo(p);
        await syncWorkspacesAndRepos({ forcePreserveSelection: true });
      })
    );
  });

  // Bind initial lists
  const localListEl = $('local-branches-list');
  if (localListEl) {
    if (ui.batchMode) bindBatchRowSelection(localListEl, initialFilteredLocal);
    else bindBranchRowActions(localListEl);
  }
  if (ui.batchMode) {
    bindBatchBarEvents(initialFilteredLocal);
  }
  const remoteListEl = $('remote-branches-list');
  if (remoteListEl) {
    bindBranchRowActions(remoteListEl);
  }

  // Restore scroll & filter input focus
  if (viewport) viewport.scrollTop = prevScrollTop;
  if (activeId === 'local-branch-filter' || activeId === 'remote-branch-filter') {
    const restored = $(activeId);
    if (restored) {
      restored.focus();
      if (activeSelStart !== null && activeSelEnd !== null) {
        try {
          restored.setSelectionRange(activeSelStart, activeSelEnd);
        } catch {}
      }
    }
  }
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
    if (document.hidden) return;
    const changed = await checkWorkspaceChanges();
    if (changed || !state.activeRepoRoot) return;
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
  }, 4000);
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
    withActionGuard('refresh-all', $('btn-refresh'), () => syncWorkspacesAndRepos({ forcePreserveSelection: true }))
  );

  const ensureDirPickerDom = () => {
    const pathBar = $('path-input-bar');
    if (pathBar && !$('btn-browse-path')) {
      const btn = document.createElement('button');
      btn.id = 'btn-browse-path';
      btn.className = 'btn';
      btn.title = '浏览并选择本地目录';
      btn.textContent = '选择';
      const applyBtn = $('btn-apply-path');
      if (applyBtn && applyBtn.parentNode === pathBar) {
        pathBar.insertBefore(btn, applyBtn);
      } else {
        pathBar.appendChild(btn);
      }
    }
    if (!$('dir-picker-modal')) {
      const host = document.querySelector('.app-layout') || document.body;
      if (host) {
        const tpl = document.createElement('template');
        tpl.innerHTML = `
          <div id="dir-picker-modal" class="modal-overlay" hidden>
            <div class="modal-box modal-picker">
              <div class="modal-header modal-header-row">
                <span class="modal-title">选择本地仓库目录</span>
                <button id="btn-picker-close" class="icon-btn-xs" title="关闭">${ICONS.close}</button>
              </div>
              <div class="picker-toolbar">
                <button id="btn-picker-up" class="btn btn-xs" title="返回上级目录">上级</button>
                <button id="btn-picker-root" class="btn btn-xs" title="回到根目录">/</button>
                <button id="btn-picker-home" class="btn btn-xs" title="前往用户主目录">~</button>
                <button id="btn-picker-hidden" class="btn btn-xs" title="显示或隐藏以 . 开头的目录">.*</button>
                <input type="text" id="picker-filter" class="picker-filter" placeholder="筛选子目录..." autocomplete="off" />
              </div>
              <div id="picker-breadcrumbs" class="picker-breadcrumbs"></div>
              <div id="picker-notice" class="picker-notice" hidden></div>
              <div id="picker-list" class="picker-list"></div>
              <div class="modal-footer picker-footer">
                <div class="picker-footer-left">
                  <span id="picker-current-badge" class="picker-git-tag" hidden>Git 仓库</span>
                </div>
                <div class="picker-footer-right">
                  <button id="btn-picker-cancel" class="btn btn-sm">取消</button>
                  <button id="btn-picker-select-current" class="btn btn-sm btn-primary">选择当前目录</button>
                </div>
              </div>
            </div>
          </div>
        `;
        host.appendChild(tpl.content.firstElementChild);
      }
    }
  };
  ensureDirPickerDom();

  const openPathBar = () => {
    const bar = $('path-input-bar');
    if (!bar) return;
    bar.hidden = false;
    $('manual-path-input')?.focus();
  };
  $('btn-add-folder')?.addEventListener('click', openPathBar);
  $('btn-empty-add')?.addEventListener('click', openPathBar);
  $('btn-cancel-path')?.addEventListener('click', () => {
    const bar = $('path-input-bar');
    if (bar) bar.hidden = true;
  });

  const addExtraRepoPath = async (rawPath, { triggerBtn = null, fromPicker = false } = {}) => {
    const p = String(rawPath || '').trim();
    if (!p) {
      if (!fromPicker) {
        showToast('请输入本地路径，或点击「选择」浏览目录');
        $('manual-path-input')?.focus();
      }
      return false;
    }
    return withActionGuard('apply-path', triggerBtn, async () => {
      try {
        const scopeKey =
          state.extraRootsScopeKey || getExtraRootsScopeKey(state.conversationId, state.workspaceUris);
        const currentList = loadExtraRoots(scopeKey);
        const probe = await fetchApi('/api/repos', {
          workspaceUris: state.workspaceUris,
          extraRoots: [...currentList, p],
        });
        if (!probe || !probe.ok) {
          showToast(`添加仓库失败: ${probe?.error || '后端接口响应异常'}`);
          return false;
        }
        const prevSet = new Set(state.repos.map((r) => r.repoRoot));
        const addedRepos = (probe.repos || []).filter((r) => !prevSet.has(r.repoRoot));
        const pNorm = normalizePathComparable(p);
        if (addedRepos.length === 0) {
          const alreadyExists = (probe.repos || []).some((r) => isSameOrInsidePath(r.repoRoot, pNorm));
          showToast(alreadyExists ? '该仓库已在当前工作区中' : '未在该路径下发现 Git 仓库，请检查路径');
          if (alreadyExists && fromPicker) {
            setLastBrowseDir(p);
          }
          return false;
        }
        const canonicalToSave = addedRepos.length === 1 ? addedRepos[0].repoRoot : p;
        const nextList = currentList.filter(
          (item) => normalizePathComparable(item) !== normalizePathComparable(canonicalToSave)
        );
        nextList.push(canonicalToSave);
        saveExtraRoots(nextList, scopeKey);
        setLastBrowseDir(fromPicker ? p : canonicalToSave);
        const pickerModal = $('dir-picker-modal');
        if (pickerModal) pickerModal.hidden = true;
        state.dirPicker.open = false;
        const pathBar = $('path-input-bar');
        if (pathBar) pathBar.hidden = true;
        const inputEl = $('manual-path-input');
        if (inputEl) inputEl.value = '';
        state.activeRepoRoot = addedRepos[0].repoRoot;
        setRememberedRepo(addedRepos[0].repoRoot);
        await syncWorkspacesAndRepos({ forcePreserveSelection: true });
        showToast(`已挂载 ${addedRepos.length} 个仓库到当前工作区`);
        return true;
      } catch (err) {
        showToast(`添加仓库失败: ${err?.message || err || '未知错误'}`);
        return false;
      }
    });
  };

  const submitExtraRepoPath = () =>
    addExtraRepoPath($('manual-path-input')?.value || '', {
      triggerBtn: $('btn-apply-path'),
      fromPicker: false,
    });

  $('btn-apply-path')?.addEventListener('click', submitExtraRepoPath);
  $('manual-path-input')?.addEventListener('keydown', (e) => {
    if (isImeKeyEvent(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      submitExtraRepoPath();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const bar = $('path-input-bar');
      if (bar) bar.hidden = true;
    }
  });

  const buildPickerBreadcrumbs = (currentPath, rootPath) => {
    const root = rootPath || '/';
    const crumbs = [{ label: root, path: root }];
    if (!currentPath || currentPath === root) return crumbs;
    const isWin = root.includes('\\');
    const sepChar = isWin ? '\\' : '/';
    const rest = currentPath.startsWith(root) ? currentPath.slice(root.length) : currentPath;
    const parts = rest.split(/[\\/]+/).filter(Boolean);
    let acc = root;
    for (const part of parts) {
      acc = acc.endsWith(sepChar) ? `${acc}${part}` : `${acc}${sepChar}${part}`;
      crumbs.push({ label: part, path: acc });
    }
    return crumbs;
  };

  const renderDirPickerList = () => {
    const dp = state.dirPicker;
    const listEl = $('picker-list');
    if (dp.loading) {
      listEl.innerHTML = `<div class="picker-empty">正在读取目录...</div>`;
      return;
    }
    const q = dp.filter.trim().toLowerCase();
    const visibleEntries = q
      ? dp.entries.filter((ent) => ent.name.toLowerCase().includes(q))
      : dp.entries;

    if (visibleEntries.length === 0) {
      listEl.innerHTML = `<div class="picker-empty">${q ? '没有匹配的子目录' : '该目录下没有子目录'}</div>`;
      return;
    }

    listEl.innerHTML = visibleEntries
      .map(
        (ent) => `
          <div class="picker-item${ent.isGitRepo ? ' is-git' : ''}" data-path="${escapeHtml(ent.path)}" title="${escapeHtml(ent.path)}">
            <div class="picker-item-left">
              <span class="picker-item-icon">${ICONS.folder}</span>
              <span class="picker-item-name">${escapeHtml(ent.name)}</span>
            </div>
            <div class="picker-item-right">
              ${ent.isGitRepo ? '<span class="picker-git-tag">Git</span>' : ''}
              <button class="btn btn-xs picker-select-btn" data-select-path="${escapeHtml(ent.path)}" title="添加此目录">选择</button>
            </div>
          </div>
        `
      )
      .join('');

    listEl.querySelectorAll('.picker-item').forEach((row) => {
      row.addEventListener('click', () => {
        const target = row.dataset.path;
        if (target) loadDirPicker(target);
      });
    });

    listEl.querySelectorAll('.picker-select-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = btn.dataset.selectPath;
        if (target) {
          addExtraRepoPath(target, { triggerBtn: btn, fromPicker: true });
        }
      });
    });
  };

  const renderDirPickerChrome = (noticeText = '') => {
    const dp = state.dirPicker;
    $('btn-picker-up').disabled = !dp.parentPath || dp.loading;
    $('btn-picker-home').disabled = !dp.homePath || dp.loading;
    $('btn-picker-hidden').classList.toggle('is-active', dp.showHidden);
    $('picker-current-badge').hidden = !dp.isGitRepo;
    $('btn-picker-select-current').textContent = dp.isGitRepo ? '添加此 Git 仓库' : '选择当前目录';

    const noticeEl = $('picker-notice');
    if (noticeText) {
      noticeEl.textContent = noticeText;
      noticeEl.hidden = false;
    } else {
      noticeEl.textContent = '';
      noticeEl.hidden = true;
    }

    const bcEl = $('picker-breadcrumbs');
    const crumbs = buildPickerBreadcrumbs(dp.currentPath, dp.rootPath);
    bcEl.innerHTML = crumbs
      .map((c, idx) => {
        const isLast = idx === crumbs.length - 1;
        const sep = idx > 0 ? '<span class="picker-crumb-sep">/</span>' : '';
        return `${sep}<button class="picker-crumb${isLast ? ' current' : ''}" data-path="${escapeHtml(c.path)}" title="${escapeHtml(c.path)}">${escapeHtml(c.label)}</button>`;
      })
      .join('');
    bcEl.querySelectorAll('.picker-crumb').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.path;
        if (target && target !== dp.currentPath) {
          loadDirPicker(target);
        }
      });
    });
    bcEl.scrollLeft = bcEl.scrollWidth;
  };

  const loadDirPicker = async (targetPath = '') => {
    const dp = state.dirPicker;
    const seq = ++dp.requestSeq;
    dp.loading = true;
    dp.filter = '';
    $('picker-filter').value = '';
    renderDirPickerChrome();
    renderDirPickerList();

    try {
      const res = await fetchApi('/api/browse-dirs', {
        path: targetPath,
        showHidden: dp.showHidden,
      });
      if (seq !== dp.requestSeq) return;
      dp.loading = false;
      if (!res || !res.ok) {
        const msg =
          res?.status === 404
            ? '目录浏览接口未就绪，请重启 Antigravity 或重载插件（也可直接手动输入路径）'
            : `读取目录失败: ${res?.error || '接口未就绪，请重启插件后再试'}`;
        renderDirPickerChrome(msg);
        dp.entries = [];
        renderDirPickerList();
        return;
      }
      dp.currentPath = res.currentPath || '/';
      dp.parentPath = res.parentPath || null;
      dp.rootPath = res.rootPath || '/';
      dp.homePath = res.homePath || '';
      dp.isGitRepo = Boolean(res.isGitRepo);
      dp.entries = Array.isArray(res.entries) ? res.entries : [];

      let notice = '';
      if (res.fellBackToRoot) {
        notice = `上次或指定目录不存在（${res.requestedPath}），已回退到根目录 ${dp.rootPath}`;
      } else if (res.permissionError) {
        notice = `无法读取该目录内容: ${res.permissionError}`;
      }
      renderDirPickerChrome(notice);
      renderDirPickerList();
    } catch {
      if (seq !== dp.requestSeq) return;
      dp.loading = false;
      dp.entries = [];
      renderDirPickerChrome('目录浏览接口未就绪，请重启 Antigravity 或重载插件（也可直接手动输入路径）');
      renderDirPickerList();
    }
  };

  const closeDirPicker = () => {
    state.dirPicker.open = false;
    const modal = $('dir-picker-modal');
    if (modal) modal.hidden = true;
  };

  const openDirPicker = () => {
    ensureDirPickerDom();
    const modal = $('dir-picker-modal');
    if (!modal) return;
    state.dirPicker.open = true;
    modal.hidden = false;
    const inputVal = ($('manual-path-input')?.value || '').trim();
    const initialDir = inputVal || getLastBrowseDir() || '';
    loadDirPicker(initialDir);
  };

  $('btn-browse-path')?.addEventListener('click', openDirPicker);
  $('btn-picker-close')?.addEventListener('click', closeDirPicker);
  $('btn-picker-cancel')?.addEventListener('click', closeDirPicker);
  $('dir-picker-modal')?.addEventListener('click', (e) => {
    if (e.target === $('dir-picker-modal')) closeDirPicker();
  });
  $('btn-picker-up')?.addEventListener('click', () => {
    if (state.dirPicker.parentPath) loadDirPicker(state.dirPicker.parentPath);
  });
  $('btn-picker-root')?.addEventListener('click', () => {
    loadDirPicker(state.dirPicker.rootPath || '/');
  });
  $('btn-picker-home')?.addEventListener('click', () => {
    if (state.dirPicker.homePath) loadDirPicker(state.dirPicker.homePath);
  });
  $('btn-picker-hidden')?.addEventListener('click', () => {
    state.dirPicker.showHidden = !state.dirPicker.showHidden;
    loadDirPicker(state.dirPicker.currentPath);
  });
  $('picker-filter')?.addEventListener('input', (e) => {
    state.dirPicker.filter = e.target.value;
    renderDirPickerList();
  });
  $('btn-picker-select-current')?.addEventListener('click', () => {
    addExtraRepoPath(state.dirPicker.currentPath, {
      triggerBtn: $('btn-picker-select-current'),
      fromPicker: true,
    });
  });

  document.addEventListener(
    'compositionstart',
    () => {
      imeComposing = true;
    },
    true
  );
  document.addEventListener(
    'compositionend',
    () => {
      imeComposing = false;
      lastCompositionEndAt = performance.now();
    },
    true
  );

  document.addEventListener('keydown', (e) => {
    if (isImeKeyEvent(e)) return;
    if (e.key === 'Escape' && state.dirPicker.open) {
      e.preventDefault();
      closeDirPicker();
    }
  });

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
  ensureBranchModalDom();
  const submitCreateBranch = () =>
    withActionGuard('create-branch', $('btn-branch-create'), async () => {
      const name = $('new-branch-name')?.value.trim() || '';
      const startPoint = $('new-branch-start')?.value.trim() || '';
      if (!name) {
        showToast('请输入新分支名称');
        $('new-branch-name')?.focus();
        return;
      }
      closeBranchCreateModal();
      await runWriteAction('/api/create-branch', { name, startPoint }, `已创建并切换到 ${name}`);
    });

  $('btn-new-branch')?.addEventListener('click', () => openBranchCreateModal(''));
  $('btn-branch-cancel')?.addEventListener('click', closeBranchCreateModal);
  $('branch-modal')?.addEventListener('click', (e) => {
    if (e.target === $('branch-modal')) closeBranchCreateModal();
  });
  $('btn-branch-create')?.addEventListener('click', submitCreateBranch);

  $('new-branch-name')?.addEventListener('keydown', (e) => {
    if (isImeKeyEvent(e)) return;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      submitCreateBranch();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeBranchCreateModal();
    }
  });

  $('new-branch-start')?.addEventListener('input', (e) => {
    renderBranchStartSuggestions(e.target.value);
  });
  $('new-branch-start')?.addEventListener('keydown', (e) => {
    if (isImeKeyEvent(e)) return;
    const bc = state.branchCreate;
    if (e.key === 'ArrowDown' && bc.open && bc.suggestions.length > 0) {
      e.preventDefault();
      bc.activeIndex = (bc.activeIndex + 1) % bc.suggestions.length;
      updateBranchStartActiveItem();
      return;
    }
    if (e.key === 'ArrowUp' && bc.open && bc.suggestions.length > 0) {
      e.preventDefault();
      bc.activeIndex = bc.activeIndex <= 0 ? bc.suggestions.length - 1 : bc.activeIndex - 1;
      updateBranchStartActiveItem();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      submitCreateBranch();
      return;
    }
    if (e.key === 'Enter' && bc.open && bc.activeIndex >= 0 && bc.suggestions[bc.activeIndex]) {
      e.preventDefault();
      selectBranchStartSuggestion(bc.suggestions[bc.activeIndex].name);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (bc.open) {
        hideBranchStartSuggestions();
      } else {
        closeBranchCreateModal();
      }
    }
  });
  $('new-branch-start')?.addEventListener('blur', () => {
    hideBranchStartSuggestions();
  });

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

  window.addEventListener('focus', async () => {
    const changed = await checkWorkspaceChanges();
    if (!changed && state.activeRepoRoot) {
      loadActiveRepoAll({ resetGraph: false, updateBaseline: false });
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkWorkspaceChanges();
    }
  });

  // Esc exits batch branch deletion mode when no modal is open
  document.addEventListener('keydown', (e) => {
    if (isImeKeyEvent(e) || e.key !== 'Escape') return;
    if (!$('confirm-modal')?.hidden || !$('branch-modal')?.hidden || !$('dir-picker-modal')?.hidden) return;
    if (state.activeTab === 'worktrees' && state.branchUi.batchMode) {
      e.preventDefault();
      state.branchUi.batchMode = false;
      state.branchUi.selected.clear();
      state.branchUi.lastClicked = null;
      state.branchUi.lastBatchResult = null;
      renderWorktreesAndBranches();
    }
  });
}

async function init() {
  migrateLegacyExtraRoots();

  const s = getSidecar();
  if (s && typeof s.onWorkspaceChange === 'function') {
    s.onWorkspaceChange(async (newUris) => {
      if (Array.isArray(newUris)) {
        state.hasLiveSidecarUris = true;
        state.liveWorkspaceUris = Array.from(
          new Set(newUris.filter((u) => typeof u === 'string' && u.trim()))
        );
      }
      await syncWorkspacesAndRepos({ forcePreserveSelection: false });
    });
  }

  wireEvents();
  initResizer();
  await syncWorkspacesAndRepos({ forcePreserveSelection: false });
  startPolling();
}

init();
