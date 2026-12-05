---
type: module
title: ast 模块
path: "src/ast"
entrypoints: ["src/ast/types.ts", "src/ast/parser.ts", "src/ast/dependency-graph.ts"]
exports: ["SymbolKind", "CodeSymbol", "ImportEdge", "FileAstInfo", "HubMetric", "GraphAnalysisResult", "detectLanguageFromPath", "parseTsJsAst", "parsePythonAst", "parseRustAst", "parseGoAst", "parseJvmDotNetAst", "parseSourceFileAst", "resolveRelativeImport", "DependencyGraph"]
dependencies: []
created: 2026-11-23
updated: 2026-11-23
---

# ast 模块架构档案

> 本档案由职方司 (`zhifangsi bootstrap`) 基于 AST 拓扑逆向聚类生成。

## 1. 模块位置与核心入口
- **源码路径**: `src/ast` (包含 4 个源码文件)
- **核心枢纽入口**: `src/ast/types.ts`, `src/ast/parser.ts`, `src/ast/dependency-graph.ts`
- **跨模块依赖**: 无外部模块依赖

## 2. 公共导出契约 (Exported APIs)
- `export type SymbolKind` (`src/ast/types.ts:5`)
- `export interface CodeSymbol` (`src/ast/types.ts:15`)
- `export interface ImportEdge` (`src/ast/types.ts:23`)
- `export interface FileAstInfo` (`src/ast/types.ts:32`)
- `export interface HubMetric` (`src/ast/types.ts:40`)
- `export interface GraphAnalysisResult` (`src/ast/types.ts:47`)
- `export function detectLanguageFromPath(filePath: string)` (`src/ast/parser.ts:6`)
- `export function parseTsJsAst(filePath: string, code: string)` (`src/ast/parser.ts:21`)
- `export function parsePythonAst(filePath: string, code: string)` (`src/ast/parser.ts:270`)
- `export function parseRustAst(filePath: string, code: string)` (`src/ast/parser.ts:361`)
- `export function parseGoAst(filePath: string, code: string)` (`src/ast/parser.ts:436`)
- `export function parseJvmDotNetAst(filePath: string, code: string)` (`src/ast/parser.ts:524`)
- `export function parseSourceFileAst(filePath: string, code: string)` (`src/ast/parser.ts:578`)
- `export function resolveRelativeImport(fromFile: string, specifier: string, allFiles: string[])` (`src/ast/parser.ts:649`)
- `export class DependencyGraph` (`src/ast/dependency-graph.ts:4`)
- `export interface SkeletonOptions` (`src/ast/skeletonizer.ts:17`)
- `export interface ModuleSkeleton` (`src/ast/skeletonizer.ts:23`)
- `export function shouldIgnorePath(relPath: string, extraIgnores: (string | RegExp)` (`src/ast/skeletonizer.ts:40`)
- `export function stripBraceBodies(code: string)` (`src/ast/skeletonizer.ts:79`)
- `export function skeletonizePython(code: string)` (`src/ast/skeletonizer.ts:193`)
- `export function skeletonizeTypeScript(code: string)` (`src/ast/skeletonizer.ts:273`)
- `export function skeletonizeRust(code: string)` (`src/ast/skeletonizer.ts:280`)
- `export function skeletonizeGo(code: string)` (`src/ast/skeletonizer.ts:287`)
- `export function skeletonizeCode(code: string, language: string, _options?: SkeletonOptions)` (`src/ast/skeletonizer.ts:294`)
- `export interface CodebaseSkeletonResult` (`src/ast/skeletonizer.ts:384`)
