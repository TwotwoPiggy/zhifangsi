# Subsystem Architecture: src-init

Contains 1 modules from directory `src-init`.

**Metrics:** 1 modules, 787 raw lines → 84 skeleton lines (89% token reduction).

## Modules & Components

### `src/init/scaffold.ts`
*Language: typescript | Lines: 84 (original: 787)*

```typescript
import * as fs from 'fs'
import * as path from 'path'
import type { DependencyGraph } from '../ast/dependency-graph.js'
import {
  createModuleSkeleton,
  buildSubsystemSourceDocument,
  shouldIgnorePath,
  type ModuleSkeleton,
} from '../ast/skeletonizer.js'
import {
  resolveStoragePaths,
  upsertRepoRegistry,
  type StorageResolveOptions,
} from '../config/storage.js'

export interface InitProjectOptions extends StorageResolveOptions {
  projectName?: string
  force?: boolean
  withObsidian?: boolean
  createSampleInvariant?: boolean
  registerRegistry?: boolean
}

export interface InitProjectResult {
  projectName: string
  createdFiles: string[]
  createdDirs: string[]
  skippedFiles: string[]
  repoRoot: string
  storageRoot: string
  storageMode: 'local' | 'centralized' | 'custom'
  schemaPath: string
  wikiPath: string
}

export interface BootstrapModulesOptions extends StorageResolveOptions {
  force?: boolean
  registerRegistry?: boolean
}

export interface BootstrapModulesResult {
  modulesCreated: string[]
  modulesSkipped: string[]
  wikiDir: string
  storageMode: 'local' | 'centralized' | 'custom'
}

function detectProjectInfo(targetDir: string): { /* implementation omitted */ } { /* implementation omitted */ }

export function generateSchemaContent(): string { /* implementation omitted */ }

export function generatePurposeContent(
  projectName: string,
  techStack: string,
  repoRoot?: string
): string { /* implementation omitted */ }

export function generateIndexContent(): string { /* implementation omitted */ }

export function generateOverviewContent(projectName: string): string { /* implementation omitted */ }

export function generateLogContent(): string { /* implementation omitted */ }

export function generateSampleInvariantContent(): string { /* implementation omitted */ }

export function initWikiProject(
  targetDir: string,
  options: InitProjectOptions = {}
): InitProjectResult { /* implementation omitted */ }

/**
 * 存量代码库冷启动自动建档：根据 AST 目录结构自动聚类生成 wiki/modules/*.md
 */
export function bootstrapWikiModules(
  targetDir: string,
  graph: DependencyGraph,
  options: BootstrapModulesOptions = {}
): BootstrapModulesResult { /* implementation omitted */ }

  const manifestPath = path.join(outDir, 'codebase-manifest.md')
  if (!fs.existsSync(manifestPath) || options.force) { /* implementation omitted */ } else { /* implementation omitted */ }

  return { /* implementation omitted */ }
}
```
