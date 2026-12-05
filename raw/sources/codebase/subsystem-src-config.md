# Subsystem Architecture: src-config

Contains 1 modules from directory `src-config`.

**Metrics:** 1 modules, 790 raw lines → 82 skeleton lines (90% token reduction).

## Modules & Components

### `src/config/storage.ts`
*Language: typescript | Lines: 82 (original: 790)*

```typescript
import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import * as crypto from 'crypto'

export type StorageMode = 'local' | 'centralized'

export interface ZhifangsiGlobalConfig {
  version: number
  storageMode: StorageMode
  vaultDir: string
  repoOverrides: Record<string, string>
}

export interface ZhifangsiProjectConfig {
  storageMode?: StorageMode
  wikiDir?: string
  storageRoot?: string
  slug?: string
  summary?: string
  keywords?: string[]
}

export interface StorageResolveOptions {
  wikiDir?: string
  storageMode?: StorageMode
  vaultDir?: string
  configPath?: string
}

export type StorageResolutionSource =
  | 'explicit'
  | 'env'
  | 'project-config'
  | 'global-override'
  | 'global-centralized'
  | 'default-local'

export interface ResolvedStoragePaths {
  repoRoot: string
  storageRoot: string
  wikiDir: string
  mode: 'local' | 'centralized' | 'custom'
  source: StorageResolutionSource
  slug: string
  vaultDir: string
  registryPath: string
}

export interface RepoRegistryEntry {
  slug: string
  name: string
  repoPath: string
  storageRoot: string
  wikiDir: string
  storageMode: 'local' | 'centralized' | 'custom'
  techStack?: string
  summary?: string
  modules?: string[]
  workflows?: string[]
  invariants?: string[]
  keywords?: string[]
  updatedAt: string
}

export interface RepoRegistry {
  version: number
  updatedAt: string
  repos: RepoRegistryEntry[]
}

const PROJECT_CONFIG_FILE = '.zhifangsi.json'

/**
 * 规范化路径用于跨平台比较与键值查找（Windows 下大小写不敏感）
 */
export function normalizeRepoKey(targetPath: string): string { /* implementation omitted */ }

/**
 * 展开开头的 ~ 为用户主目录
 */
export function expandHomePath(inputPath: string): string { /* implementation omitted */ }
```
