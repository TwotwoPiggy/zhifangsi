---
type: module
title: init 模块
path: "src/init"
entrypoints: ["src/init/scaffold.ts"]
exports: ["InitProjectOptions", "InitProjectResult", "BootstrapModulesOptions", "BootstrapModulesResult", "generateSchemaContent", "generateIndexContent", "generateOverviewContent", "generateLogContent", "generateSampleInvariantContent", "PrepareSourcesOptions", "PrepareSourcesResult"]
dependencies: ["[[modules/ast]]", "[[modules/config]]"]
created: 2026-11-23
updated: 2026-11-23
---

# init 模块架构档案

> 本档案由职方司 (`zhifangsi bootstrap`) 基于 AST 拓扑逆向聚类生成。

## 1. 模块位置与核心入口
- **源码路径**: `src/init` (包含 1 个源码文件)
- **核心枢纽入口**: `src/init/scaffold.ts`
- **跨模块依赖**: [[modules/ast]], [[modules/config]]

## 2. 公共导出契约 (Exported APIs)
- `export interface InitProjectOptions` (`src/init/scaffold.ts:16`)
- `export interface InitProjectResult` (`src/init/scaffold.ts:24`)
- `export interface BootstrapModulesOptions` (`src/init/scaffold.ts:36`)
- `export interface BootstrapModulesResult` (`src/init/scaffold.ts:41`)
- `export function generateSchemaContent()` (`src/init/scaffold.ts:83`)
- `export function generateIndexContent()` (`src/init/scaffold.ts:211`)
- `export function generateOverviewContent(projectName: string)` (`src/init/scaffold.ts:234`)
- `export function generateLogContent()` (`src/init/scaffold.ts:264`)
- `export function generateSampleInvariantContent()` (`src/init/scaffold.ts:274`)
- `export interface PrepareSourcesOptions` (`src/init/scaffold.ts:582`)
- `export interface PrepareSourcesResult` (`src/init/scaffold.ts:591`)
