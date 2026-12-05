# Subsystem Architecture: src-bridge

Contains 2 modules from directory `src-bridge`.

**Metrics:** 2 modules, 210 raw lines → 83 skeleton lines (60% token reduction).

## Modules & Components

### `src/bridge/client.ts`
*Language: typescript | Lines: 62 (original: 134)*

```typescript
/**
 * Zhifangsi - LLM Wiki Bridge Client
 * Connects the lightweight CLI/MCP tool to the running LLM Wiki desktop application.
 */

export interface BridgeConfig {
  baseUrl?: string
  token?: string
  timeoutMs?: number
}

export interface BridgeProject {
  id: string
  name: string
  path: string
  isCurrent?: boolean
}

export interface BridgeSearchResult {
  mode: string
  hits: Array< { /* implementation omitted */ }>
}

export class LLMWikiBridge {
  private baseUrl: string
  private token?: string
  private timeoutMs: number

  constructor(config: BridgeConfig = {}) { /* implementation omitted */ }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T | null> { /* implementation omitted */ }

  /**
   * Check whether LLM Wiki desktop app is running and accessible
   */
  public async isAvailable(): Promise<boolean> { /* implementation omitted */ }

  /**
   * List projects registered in LLM Wiki
   */
  public async listProjects(): Promise<BridgeProject[]> { /* implementation omitted */ }

  /**
   * Find project by repository directory path
   */
  public async findProjectByPath(targetPath: string): Promise<BridgeProject | null> { /* implementation omitted */ }

  /**
   * Request LLM Wiki to vectorize/embed a newly generated wiki markdown page
   */
  public async embedPage(projectId: string, relPath: string): Promise<boolean> { /* implementation omitted */ }

  /**
   * Perform hybrid semantic search through LLM Wiki LanceDB
   */
  public async search(projectId: string, query: string, topK = 10): Promise<BridgeSearchResult | null> { /* implementation omitted */ }

  /**
   * Request LLM Wiki to re-scan raw source files
   */
  public async rescanSources(projectId: string): Promise<boolean> { /* implementation omitted */ }
}
```

### `src/bridge/sync.ts`
*Language: typescript | Lines: 21 (original: 76)*

```typescript
import { LLMWikiBridge } from './client.js'
import { resolveStoragePaths, type StorageResolveOptions } from '../config/storage.js'
import * as fs from 'fs'
import * as path from 'path'

export interface SyncOptions extends StorageResolveOptions {
  projectDir: string
  wikiDir?: string
}

export interface SyncReport {
  bridgeActive: boolean
  projectId?: string
  pagesSynced: string[]
  errors: string[]
}

/**
 * Synchronize local wiki/ architecture pages to LLM Wiki desktop application if running
 */
export async function syncToLLMWiki(options: SyncOptions, bridge = new LLMWikiBridge()): Promise<SyncReport> { /* implementation omitted */ }
```
