---
type: module
title: bridge 模块
path: "src/bridge"
entrypoints: ["src/bridge/client.ts", "src/bridge/sync.ts"]
exports: ["BridgeConfig", "BridgeProject", "BridgeSearchResult", "LLMWikiBridge", "SyncOptions", "SyncReport", "syncToLLMWiki"]
dependencies: ["[[modules/config]]"]
created: 2026-11-23
updated: 2026-11-23
---

# bridge 模块架构档案

> 本档案由职方司 (`zhifangsi bootstrap`) 基于 AST 拓扑逆向聚类生成。

## 1. 模块位置与核心入口
- **源码路径**: `src/bridge` (包含 2 个源码文件)
- **核心枢纽入口**: `src/bridge/client.ts`, `src/bridge/sync.ts`
- **跨模块依赖**: [[modules/config]]

## 2. 公共导出契约 (Exported APIs)
- `export interface BridgeConfig` (`src/bridge/client.ts:6`)
- `export interface BridgeProject` (`src/bridge/client.ts:12`)
- `export interface BridgeSearchResult` (`src/bridge/client.ts:19`)
- `export class LLMWikiBridge` (`src/bridge/client.ts:29`)
- `export interface SyncOptions` (`src/bridge/sync.ts:6`)
- `export interface SyncReport` (`src/bridge/sync.ts:11`)
- `export function syncToLLMWiki(options: SyncOptions, bridge = new LLMWikiBridge()` (`src/bridge/sync.ts:21`)
