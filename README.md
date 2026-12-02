# Git Tree (`agy-git-tree`)

A native-style, zero-dependency **Sidecar UI plugin** for **Google Antigravity** that brings a full multi-repo Git workbench directly into the auxiliary pane.

原生风格的 **Google Antigravity** 多仓库 Git 工作台插件（零第三方 npm 依赖、原生主题变量适配）。

## Features / 核心特性

- **Multi-Repo Discovery / 多仓库自动发现**：Automatically detects all Git repositories across active workspaces (plus manual folder add).
- **Commit Graph / 多泳道提交图**：Interactive SVG commit graph with branch/tag refs, author, relative time, search, and pagination.
- **Working Tree & Diff Viewer / 工作区变更与 Diff 预览**：Staged, unstaged, and untracked file lists with unified diff rendering, large-diff truncation protection, and binary file detection.
- **Safe Tier 1–3 Git Operations / 安全可控的 Git 操作**：
  - Fetch / Fetch All / Pull / Push
  - Stage / Unstage / Commit / Commit & Push / Soft Undo (`HEAD~1`)
  - Stash Push & Pop
  - Branch Switch / Create / Merge / Safe Delete & Batch Delete (`git branch -d`, opt-in `-D`) / Cherry-pick
  - Discard untracked files safely to Trash (never `rm -rf`, no `reset --hard`, no `push --force`)
- **Worktrees & HEAD Drift Monitor / Worktree 与 HEAD 漂移监控**：Inspect linked worktrees and get alerted when HEAD moves externally.
- **Ask Agent Integration / Ask Agent 联动**：Send file/commit review context directly to the Antigravity agent.

## Platform & Requirements / 运行环境

- **OS**: macOS (currently uses macOS Trash & `pbcopy` for discard-to-trash and clipboard copy)
- **Runtime**: Node.js >= 18, `git`

## Installation / 安装方式

### Option 1: Antigravity CLI
```bash
agy plugin install https://github.com/RandZwj/agy-git-tree
```

### Option 2: Manual Git Clone
```bash
git clone https://github.com/RandZwj/agy-git-tree.git ~/.gemini/config/plugins/agy-git-tree
```
Then open Antigravity **Customizations** and enable **Git Tree**.

## Testing / 运行测试

```bash
node --test tests/git-service.test.mjs
```

## License

[MIT](./LICENSE)
