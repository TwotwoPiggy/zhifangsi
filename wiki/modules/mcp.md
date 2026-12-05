---
type: module
title: mcp 模块
path: "src/mcp"
entrypoints: ["src/mcp/helpers.ts", "src/mcp/onboard.ts", "src/mcp/server.ts"]
exports: ["loadTsConfigAliases", "buildWorkspaceGraph", "LocalSearchHit", "ChangeImpactResult", "OnboardOptions", "OnboardBridgeState", "OnboardResult", "formatOnboardReport", "createZhifangsiMcpServer", "runZhifangsiMcpServer"]
dependencies: ["[[modules/ast]]", "[[modules/invariants]]", "[[modules/config]]", "[[modules/init]]", "[[modules/bridge]]"]
created: 2026-11-23
updated: 2026-11-23
---

# mcp 模块架构档案

> 本档案由职方司 (`zhifangsi bootstrap`) 基于 AST 拓扑逆向聚类生成。

## 1. 模块位置与核心入口
- **源码路径**: `src/mcp` (包含 3 个源码文件)
- **核心枢纽入口**: `src/mcp/helpers.ts`, `src/mcp/onboard.ts`, `src/mcp/server.ts`
- **跨模块依赖**: [[modules/ast]], [[modules/invariants]], [[modules/config]], [[modules/init]], [[modules/bridge]]

## 2. 公共导出契约 (Exported APIs)
- `export function loadTsConfigAliases(rootDir: string)` (`src/mcp/helpers.ts:14`)
- `export function buildWorkspaceGraph(rootDir: string)` (`src/mcp/helpers.ts:51`)
- `export interface LocalSearchHit` (`src/mcp/helpers.ts:164`)
- `export interface ChangeImpactResult` (`src/mcp/helpers.ts:379`)
- `export interface OnboardOptions` (`src/mcp/onboard.ts:19`)
- `export type OnboardBridgeState` (`src/mcp/onboard.ts:34`)
- `export interface OnboardResult` (`src/mcp/onboard.ts:40`)
- `export function formatOnboardReport(result: OnboardResult)` (`src/mcp/onboard.ts:190`)
- `export function createZhifangsiMcpServer(bridge = new LLMWikiBridge()` (`src/mcp/server.ts:35`)
- `export function runZhifangsiMcpServer()` (`src/mcp/server.ts:641`)
