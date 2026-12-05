---
type: module
title: scripts 模块
path: "scripts"
entrypoints: ["scripts/install-antigravity.mjs", "scripts/codebase-prep.mjs", "scripts/release.mjs"]
exports: ["runInstaller"]
dependencies: []
created: 2026-11-23
updated: 2026-11-23
---

# scripts 模块架构档案

> 本档案由职方司 (`zhifangsi bootstrap`) 基于 AST 拓扑逆向聚类生成。

## 1. 模块位置与核心入口
- **源码路径**: `scripts` (包含 3 个源码文件)
- **核心枢纽入口**: `scripts/install-antigravity.mjs`, `scripts/codebase-prep.mjs`, `scripts/release.mjs`
- **跨模块依赖**: 无外部模块依赖

## 2. 公共导出契约 (Exported APIs)
- `export function runInstaller(rawArgs = [])` (`scripts/install-antigravity.mjs:304`)
