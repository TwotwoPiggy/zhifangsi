# Subsystem Architecture: src-mcp

Contains 3 modules from directory `src-mcp`.

**Metrics:** 3 modules, 1424 raw lines → 286 skeleton lines (80% token reduction).

## Modules & Components

### `src/mcp/helpers.ts`
*Language: typescript | Lines: 95 (original: 508)*

```typescript
import * as fs from 'fs'
import * as path from 'path'
import { parseSourceFileAst } from '../ast/parser.js'
import { DependencyGraph } from '../ast/dependency-graph.js'
import type { FileAstInfo } from '../ast/types.js'
import { createModuleSkeleton, shouldIgnorePath } from '../ast/skeletonizer.js'
import { loadInvariantsFromWorkspace, checkInvariants, matchPathGlob } from '../invariants/checker.js'
import { extractFrontmatter } from '../invariants/parser.js'
import { resolveStoragePaths, type StorageResolveOptions } from '../config/storage.js'

/**
 * Load path aliases from tsconfig.json if present (e.g., "@/*": ["src/*"])
 */
export function loadTsConfigAliases(rootDir: string): Record<string, string> { /* implementation omitted */ }

/**
 * Recursively scans directory for code files and builds an AST DependencyGraph
 */
export function buildWorkspaceGraph(rootDir: string): DependencyGraph { /* implementation omitted */ }

/**
 * Format a comprehensive codebase map for AI Agents
 */
export function formatZhifangsiMap(
  rootDir: string,
  graph: DependencyGraph,
  bridgeOnline: boolean,
  storageOptions: StorageResolveOptions = {}
): string { /* implementation omitted */ }

export interface LocalSearchHit {
  kind: 'wiki' | 'symbol' | 'file'
  title: string
  path: string
  score: number
  snippet: string
}

/**
 * 单机独立模式 (Standalone Mode) 下的本地混合检索：同时检索 wiki/**\/*.md 与 AST 符号表
 */
export function searchLocalWorkspace(
  rootDir: string,
  query: string,
  graph: DependencyGraph,
  storageOptions: StorageResolveOptions = {}
): LocalSearchHit[] { /* implementation omitted */ }

/**
 * 基于 Super-agent 局部性原理 (Inline & Spill) 提取目标文件或模块的局部邻域代码骨架
 */
export function generateNeighborhoodSkeleton(
  rootDir: string,
  target: string,
  graph: DependencyGraph,
  hops = 1,
  storageOptions: StorageResolveOptions = {}
): string { /* implementation omitted */ }

export interface ChangeImpactResult {
  targetFiles: string[]
  directCallers: string[]
  deepAffectedFiles: string[]
  affectedModules: string[]
  affectedWorkflows: string[]
  touchedTopHubs: Array< { /* implementation omitted */ }>
  markdown: string
}

/**
 * 变更爆炸半径、核心关隘防撞车与回归测试业务流召回探针
 */
export function analyzeChangeImpact(
  rootDir: string,
  files: string[],
  graph: DependencyGraph,
  storageOptions: StorageResolveOptions = {}
): ChangeImpactResult { /* implementation omitted */ }`,
    `- **直接上游调用方 ($ { /* implementation omitted */ })**: $ { /* implementation omitted */ }`,
    `- **深度影响闭包 ($ { /* implementation omitted */ })**: $ { /* implementation omitted */ }`,
    `- **波及业务模块**: $ { /* implementation omitted */ }`,
    `- **建议回归验证的业务流水线**: $ { /* implementation omitted */ }`,
  ]

  if (touchedTopHubs.length > 0) {
    lines.push(`\n## ⚠ 高危咽喉要道变更预警 (Multi-Worker Collision Alert)`)
    for (const hub of touchedTopHubs) {
      lines.push(
        `- **[高危关隘 Top #$ { /* implementation omitted */ }] \`${hub.filePath}\`** (PageRank: ${hub.scorePercent}): 该文件为全库高耦合核心枢纽，Router 调度时请锁定该文件防止其他并行 Worker 同时修改，合并前须经门下省/人工重点审阅！`
      )
    }
  }

  return { /* implementation omitted */ }
}
```

### `src/mcp/onboard.ts`
*Language: typescript | Lines: 75 (original: 260)*

```typescript
import * as fs from 'fs'
import * as path from 'path'
import {
  initWikiProject,
  bootstrapWikiModules,
  prepareCodebaseSources,
  type InitProjectResult,
  type BootstrapModulesResult,
  type PrepareSourcesResult,
} from '../init/scaffold.js'
import { LLMWikiBridge } from '../bridge/client.js'
import { syncToLLMWiki, type SyncReport } from '../bridge/sync.js'
import {
  resolveStoragePaths,
  type StorageResolveOptions,
} from '../config/storage.js'
import { buildWorkspaceGraph, formatZhifangsiMap } from './helpers.js'

export interface OnboardOptions extends StorageResolveOptions {
  targetDir: string
  projectName?: string
  force?: boolean
  /** 是否执行 AST 聚类生成 wiki/modules/*.md，默认 true */
  bootstrap?: boolean
  /** 是否提取子系统代码骨架并抄送 CODEBASE_MAP.md 到 raw/sources/，默认 true */
  prepSources?: boolean
  /** 若 <repoRoot>/CODEBASE_MAP.md 尚不存在（或 force=true），是否自动测绘生成，默认 true */
  generateMap?: boolean
  /** 若 LLM Wiki 桌面端在线且项目已挂载，是否自动执行向量同步与源重扫，默认 true */
  autoSync?: boolean
  registerRegistry?: boolean
}

export type OnboardBridgeState =
  | 'synced'
  | 'online-mounted'
  | 'online-unmounted'
  | 'offline'

export interface OnboardResult {
  projectName: string
  repoRoot: string
  storageRoot: string
  wikiDir: string
  storageMode: 'local' | 'centralized' | 'custom'
  init: InitProjectResult
  bootstrap?: BootstrapModulesResult
  codebaseMapPath?: string
  codebaseMapGenerated: boolean
  codebaseMapExisted: boolean
  prepSources?: PrepareSourcesResult
  bridgeState: OnboardBridgeState
  bridgeProjectId?: string
  bridgeProjectName?: string
  sync?: SyncReport
  sourcesRescanned: boolean
}

/**
 * 一键完成代码库冷启动建档与 LLM Wiki 接入编排：
 * 1. 初始化 schema.md / purpose.md / wiki/ 10类子目录 / raw/sources/ / .obsidian/
 * 2. AST 拓扑聚类生成 wiki/modules/*.md 档案与双链
 * 3. 复用或生成 CODEBASE_MAP.md 战略舆图
 * 4. 提取高密度子系统代码骨架与舆图副本到 raw/sources/
 * 5. 探测 LLM Wiki 桌面端：已挂载则自动同步向量库与重扫源，未挂载则给出精准挂载指引
 */
export async function onboardWikiWorkspace(
  options: OnboardOptions,
  bridge = new LLMWikiBridge()
): Promise<OnboardResult> { /* implementation omitted */ }

/**
 * 将一键初始化与接入结果格式化为清晰易读的 Markdown 报告
 */
export function formatOnboardReport(result: OnboardResult): string { /* implementation omitted */ }
```

### `src/mcp/server.ts`
*Language: typescript | Lines: 116 (original: 656)*

```typescript
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { LLMWikiBridge } from '../bridge/client.js'
import {
  buildWorkspaceGraph,
  formatZhifangsiMap,
  searchLocalWorkspace,
  generateNeighborhoodSkeleton,
  analyzeChangeImpact,
} from './helpers.js'
import {
  loadInvariantsFromWorkspace,
  checkInvariants,
  formatInvariantReport,
} from '../invariants/checker.js'
import { extractFrontmatter } from '../invariants/parser.js'
import { generateCodebaseSkeleton } from '../ast/skeletonizer.js'
import { bootstrapWikiModules } from '../init/scaffold.js'
import { onboardWikiWorkspace, formatOnboardReport } from './onboard.js'
import {
  resolveStoragePaths,
  loadGlobalConfig,
  searchRepoRegistry,
  formatRepoRegistryReport,
  upsertRepoRegistry,
} from '../config/storage.js'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

export function createZhifangsiMcpServer(bridge = new LLMWikiBridge()) { /* implementation omitted */ }

        // Local Standalone Fallback: search local wiki/**/*.md + AST symbols
        const graph = buildWorkspaceGraph(targetDir)
        const localHits = searchLocalWorkspace(targetDir, query, graph, { /* implementation omitted */ })
        if (localHits.length > 0) { /* implementation omitted */ }

        return { /* implementation omitted */ }
      }

      case 'zhifangsi_bridge_status': { /* implementation omitted */ }

      case 'zhifangsi_check_invariants': { /* implementation omitted */ }

      case 'zhifangsi_skeleton': { /* implementation omitted */ }

      case 'zhifangsi_impact': { /* implementation omitted */ }

      case 'zhifangsi_init': { /* implementation omitted */ }

      case 'zhifangsi_bootstrap': { /* implementation omitted */ }`,
          `- 已存在并跳过 ($ { /* implementation omitted */ }): $ { /* implementation omitted */ }`,
        ].join('\n')
        return { content: [{ type: 'text', text }] }
      }

      case 'zhifangsi_repos': {
        const query = args.query ? String(args.query) : undefined
        const vaultDir = args.vault_dir ? String(args.vault_dir) : undefined
        const globalCfg = loadGlobalConfig()
        const effectiveVault = vaultDir || process.env.ZHIFANGSI_VAULT_DIR || globalCfg.vaultDir
        const entries = searchRepoRegistry(query, vaultDir)
        const text = formatRepoRegistryReport(entries, {
          query,
          vaultDir: effectiveVault,
          storageMode: globalCfg.storageMode,
        })
        return {
          content: [
            { type: 'text', text },
            {
              type: 'text',
              text: JSON.stringify(
                {
                  storageMode: globalCfg.storageMode,
                  vaultDir: effectiveVault,
                  totalMatches: entries.length,
                  repos: entries,
                },
                null,
                2
              ),
            },
          ],
        }
      }

      default:
        return {
          content: [{ type: 'text', text: `未知工具指令: $ { /* implementation omitted */ }` }],
        }
    }
  })

  return server
}

export async function runZhifangsiMcpServer() {
  const server = createZhifangsiMcpServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
) {
  runZhifangsiMcpServer().catch((err) => {
    console.error('[Zhifangsi MCP Error]', err)
    process.exit(1)
  })
}
```
