---
type: module
title: invariants 模块
path: "src/invariants"
entrypoints: ["src/invariants/types.ts", "src/invariants/parser.ts", "src/invariants/checker.ts"]
exports: ["InvariantSeverity", "InvariantStatus", "DenyImportConstraint", "AllowOnlyConstraint", "IsolatedModuleConstraint", "NoCircularDependencyConstraint", "InvariantConstraint", "InvariantDefinition", "InvariantViolation", "InvariantCheckReport", "extractFrontmatter", "parseSimpleYaml", "normalizeConstraints", "inferConstraintsFromRules", "parseInvariantFile"]
dependencies: ["[[modules/ast]]", "[[modules/config]]"]
created: 2026-11-23
updated: 2026-11-23
---

# invariants 模块架构档案

> 本档案由职方司 (`zhifangsi bootstrap`) 基于 AST 拓扑逆向聚类生成。

## 1. 模块位置与核心入口
- **源码路径**: `src/invariants` (包含 3 个源码文件)
- **核心枢纽入口**: `src/invariants/types.ts`, `src/invariants/parser.ts`, `src/invariants/checker.ts`
- **跨模块依赖**: [[modules/ast]], [[modules/config]]

## 2. 公共导出契约 (Exported APIs)
- `export type InvariantSeverity` (`src/invariants/types.ts:5`)
- `export type InvariantStatus` (`src/invariants/types.ts:6`)
- `export interface DenyImportConstraint` (`src/invariants/types.ts:11`)
- `export interface AllowOnlyConstraint` (`src/invariants/types.ts:21`)
- `export interface IsolatedModuleConstraint` (`src/invariants/types.ts:31`)
- `export interface NoCircularDependencyConstraint` (`src/invariants/types.ts:41`)
- `export type InvariantConstraint` (`src/invariants/types.ts:47`)
- `export interface InvariantDefinition` (`src/invariants/types.ts:56`)
- `export interface InvariantViolation` (`src/invariants/types.ts:73`)
- `export interface InvariantCheckReport` (`src/invariants/types.ts:89`)
- `export function extractFrontmatter(content: string)` (`src/invariants/parser.ts:12`)
- `export function parseSimpleYaml(yamlText: string)` (`src/invariants/parser.ts:31`)
- `export function normalizeConstraints(rawConstraints: any[] = [])` (`src/invariants/parser.ts:166`)
- `export function inferConstraintsFromRules(rules: string[] = [])` (`src/invariants/parser.ts:261`)
- `export function parseInvariantFile(filePath: string, fileContent: string)` (`src/invariants/parser.ts:337`)
- `export function globToRegex(glob: string)` (`src/invariants/checker.ts:15`)
- `export function matchPathGlob(pattern: string, filePath: string)` (`src/invariants/checker.ts:56`)
- `export interface CheckOptions` (`src/invariants/checker.ts:183`)
