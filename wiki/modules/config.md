---
type: module
title: config 模块
path: "src/config"
entrypoints: ["src/config/storage.ts"]
exports: ["StorageMode", "ZhifangsiGlobalConfig", "ZhifangsiProjectConfig", "StorageResolveOptions", "StorageResolutionSource", "ResolvedStoragePaths", "RepoRegistryEntry", "RepoRegistry", "normalizeRepoKey", "expandHomePath", "getDefaultHomeDir", "getDefaultConfigPath", "getDefaultVaultDir", "getDefaultGlobalConfig", "loadGlobalConfig"]
dependencies: []
created: 2026-11-23
updated: 2026-11-23
---

# config 模块架构档案

> 本档案由职方司 (`zhifangsi bootstrap`) 基于 AST 拓扑逆向聚类生成。

## 1. 模块位置与核心入口
- **源码路径**: `src/config` (包含 1 个源码文件)
- **核心枢纽入口**: `src/config/storage.ts`
- **跨模块依赖**: 无外部模块依赖

## 2. 公共导出契约 (Exported APIs)
- `export type StorageMode` (`src/config/storage.ts:6`)
- `export interface ZhifangsiGlobalConfig` (`src/config/storage.ts:8`)
- `export interface ZhifangsiProjectConfig` (`src/config/storage.ts:15`)
- `export interface StorageResolveOptions` (`src/config/storage.ts:24`)
- `export type StorageResolutionSource` (`src/config/storage.ts:31`)
- `export interface ResolvedStoragePaths` (`src/config/storage.ts:39`)
- `export interface RepoRegistryEntry` (`src/config/storage.ts:50`)
- `export interface RepoRegistry` (`src/config/storage.ts:66`)
- `export function normalizeRepoKey(targetPath: string)` (`src/config/storage.ts:77`)
- `export function expandHomePath(inputPath: string)` (`src/config/storage.ts:85`)
- `export function getDefaultHomeDir()` (`src/config/storage.ts:94`)
- `export function getDefaultConfigPath()` (`src/config/storage.ts:98`)
- `export function getDefaultVaultDir()` (`src/config/storage.ts:105`)
- `export function getDefaultGlobalConfig()` (`src/config/storage.ts:112`)
- `export function loadGlobalConfig(configPath?: string)` (`src/config/storage.ts:125`)
- `export function resetGlobalConfig(configPath?: string)` (`src/config/storage.ts:187`)
- `export function unsetRepoOverride(repoDir: string, configPath?: string)` (`src/config/storage.ts:214`)
- `export function loadProjectConfig(repoDir: string)` (`src/config/storage.ts:232`)
- `export function slugifyName(name: string)` (`src/config/storage.ts:260`)
- `export function loadRepoRegistry(vaultDir?: string)` (`src/config/storage.ts:538`)
- `export function searchRepoRegistry(query?: string, vaultDir?: string)` (`src/config/storage.ts:704`)
