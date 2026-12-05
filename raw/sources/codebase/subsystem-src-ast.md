# Subsystem Architecture: src-ast

Contains 4 modules from directory `src-ast`.

**Metrics:** 4 modules, 1557 raw lines → 173 skeleton lines (89% token reduction).

## Modules & Components

### `src/ast/dependency-graph.ts`
*Language: typescript | Lines: 61 (original: 298)*

```typescript
import type { FileAstInfo, GraphAnalysisResult, HubMetric } from './types.js'
import { resolveWorkspaceImport } from './parser.js'

export class DependencyGraph {
  private files = new Map<string, FileAstInfo>()
  private adjacency = new Map<string, Set<string>>() // from -> set of to
  private reverseAdjacency = new Map<string, Set<string>>() // to -> set of from

  constructor(fileInfos: FileAstInfo[] = [], aliasMap: Record<string, string> = {}) { /* implementation omitted */ }

  public addEdge(from: string, to: string) { /* implementation omitted */ }

  public getDependencies(filePath: string): string[] { /* implementation omitted */ }

  public getDependents(filePath: string): string[] { /* implementation omitted */ }

  public getAllFiles(): FileAstInfo[] { /* implementation omitted */ }

  public getFileInfo(filePath: string): FileAstInfo | undefined { /* implementation omitted */ }

  /**
   * Resolve a module slug, directory path, or explicit path list to matching file nodes in the graph.
   */
  public resolveModuleFiles(moduleNameOrPath: string, explicitPaths: string[] = []): string[] { /* implementation omitted */ }

  /**
   * External files that directly depend on any file in `moduleFiles` (excluding internal self-dependencies).
   */
  public getModuleDependents(moduleFiles: string[]): string[] { /* implementation omitted */ }

  /**
   * External files that `moduleFiles` directly import (excluding internal self-dependencies).
   */
  public getModuleDependencies(moduleFiles: string[]): string[] { /* implementation omitted */ }

  /**
   * Transitive closure of external files affected if any file in `moduleFiles` changes.
   */
  public getModuleDeepDependents(moduleFiles: string[], maxDepth = 10): string[] { /* implementation omitted */ }

  /**
   * Transitive closure of all files affected if `filePath` changes.
   * Breadth-First Search (BFS) along the reverse dependency graph.
   */
  public getDeepDependents(filePath: string, maxDepth = 10): string[] { /* implementation omitted */ }

  /**
   * Detect circular dependency cycles in the graph (e.g., ['src/a.ts', 'src/b.ts', 'src/a.ts']).
   */
  public findCircularDependencies(maxCycles = 50): string[][] { /* implementation omitted */ }

  /**
   * Compute PageRank centrality to identify architectural hubs.
   */
  public computePageRank(damping = 0.85, maxIterations = 40, tolerance = 1e-4): Map<string, number> { /* implementation omitted */ }

  /**
   * Comprehensive graph analysis
   */
  public analyze(): GraphAnalysisResult { /* implementation omitted */ }
}
```

### `src/ast/parser.ts`
*Language: typescript | Lines: 11 (original: 755)*

```typescript
import type { CodeSymbol, FileAstInfo, ImportEdge, SymbolKind } from './types.js'

/**
 * Detect programming language from file extension
 */
export function detectLanguageFromPath(filePath: string): string { /* implementation omitted */ }

/**
 * Parse TypeScript / JavaScript code for imports, exports, and declarations.
 */
export function parseTsJsAst(filePath: string, code: string): FileAstInfo { /* implementation omitted */ }
```

### `src/ast/skeletonizer.ts`
*Language: typescript | Lines: 48 (original: 450)*

```typescript
/**
 * Code Skeletonizer Utility
 *
 * Extracts high-density architectural skeletons from source code by retaining:
 * - Module docstrings and comments
 * - Imports and exports (dependency mapping)
 * - Type definitions, interfaces, structs, enums, and schemas
 * - Class declarations and method signatures
 * - Top-level function declarations and parameters
 *
 * Dense procedural implementation bodies are stripped to drastically reduce
 * token usage and noise when ingesting codebases into LLM Wiki.
 */
import * as fs from 'fs'
import * as path from 'path'

export interface SkeletonOptions {
  preserveImports?: boolean
  preserveComments?: boolean
  maxLinesPerFile?: number
}

export interface ModuleSkeleton {
  filePath: string
  language: string
  skeleton: string
  originalLines: number
  skeletonLines: number
  tokenSavingsRatio: number
}

const DEFAULT_IGNORED_PATTERNS = [
  /^[.](git|svn|hg|github|vscode|idea)($|[\\/])/i,
  /(^|[\\/])(node_modules|dist|build|target|out|coverage|__pycache__|[.]next|[.]nuxt|venv|[.]venv|env)[\\/]/i,
  /(^|[\\/])(package-lock[.]json|yarn[.]lock|pnpm-lock[.]yaml|cargo[.]lock|poetry[.]lock|composer[.]lock)$/i,
  /[.](min[.]js|min[.]css|map|bundle[.]js|d[.]ts[.]map)$/i,
  /[.](png|jpg|jpeg|gif|webp|svg|ico|pdf|zip|tar|gz|exe|dll|dylib|so|bin)$/i,
]

export function shouldIgnorePath(relPath: string, extraIgnores: (string | RegExp)[] = []): boolean { /* implementation omitted */ }

function isPreservedOpening(trimmedStmt: string): boolean { /* implementation omitted */ }

/**
 * Strips function and method bodies enclosed in balanced braces { ... }.
 * Replaces them with `{ /* ... *\/ }` while preserving signatures, types, and imports.
 */
export function stripBraceBodies(code: string): string { /* implementation omitted */ }
```

### `src/ast/types.ts`
*Language: typescript | Lines: 53 (original: 54)*

```typescript
/**
 * AST & Dependency Graph Type Definitions
 */

export type SymbolKind =
  | 'function'
  | 'class'
  | 'interface'
  | 'type'
  | 'variable'
  | 'enum'
  | 'struct'
  | 'trait'

export interface CodeSymbol {
  name: string
  kind: SymbolKind
  signature: string
  exported: boolean
  line: number
}

export interface ImportEdge {
  fromFile: string
  rawSpecifier: string
  resolvedPath?: string
  importedSymbols: string[]
  isRelative: boolean
  line?: number
}

export interface FileAstInfo {
  filePath: string
  language: string
  exports: CodeSymbol[]
  imports: ImportEdge[]
  declarations: CodeSymbol[]
}

export interface HubMetric {
  filePath: string
  score: number // PageRank or centrality score
  inDegree: number
  outDegree: number
}

export interface GraphAnalysisResult {
  nodeCount: number
  edgeCount: number
  hubs: HubMetric[]
  isolatedNodes: string[]
  circularDependencies: string[][]
}
```
