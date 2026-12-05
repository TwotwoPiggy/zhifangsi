# Subsystem Architecture: bin

Contains 2 modules from directory `bin`.

**Metrics:** 2 modules, 546 raw lines → 74 skeleton lines (86% token reduction).

## Modules & Components

### `bin/zhifangsi-mcp.mjs`
*Language: javascript | Lines: 5 (original: 9)*

```javascript
#!/usr/bin/env node

import { runZhifangsiMcpServer } from '../dist/mcp/server.js'

runZhifangsiMcpServer().catch((err) => { /* implementation omitted */ })
```

### `bin/zhifangsi.mjs`
*Language: javascript | Lines: 69 (original: 537)*

```javascript
#!/usr/bin/env node

import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'
import {
  buildWorkspaceGraph,
  formatZhifangsiMap,
  generateNeighborhoodSkeleton,
  analyzeChangeImpact,
} from '../dist/mcp/helpers.js'
import {
  loadInvariantsFromWorkspace,
  checkInvariants,
  formatInvariantReport,
} from '../dist/invariants/checker.js'
import { LLMWikiBridge } from '../dist/bridge/client.js'
import { syncToLLMWiki } from '../dist/bridge/sync.js'
import { generateCodebaseSkeleton } from '../dist/ast/skeletonizer.js'
import { runZhifangsiMcpServer } from '../dist/mcp/server.js'
import { initWikiProject, bootstrapWikiModules } from '../dist/init/scaffold.js'
import { onboardWikiWorkspace, formatOnboardReport } from '../dist/mcp/onboard.js'
import {
  getDefaultConfigPath,
  loadGlobalConfig,
  saveGlobalConfig,
  resetGlobalConfig,
  setRepoOverride,
  unsetRepoOverride,
  resolveStoragePaths,
  upsertRepoRegistry,
  searchRepoRegistry,
  formatRepoRegistryReport,
} from '../dist/config/storage.js'
import { runInstaller } from '../scripts/install-antigravity.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const pkgRoot = path.resolve(__dirname, '..')

function getLocalVersion() { /* implementation omitted */ }

async function getRemoteNpmVersion(pkgName = 'zhifangsi') { /* implementation omitted */ }

const args = process.argv.slice(2)
let command = args[0] || 'help'

/**
 * 解析通用命令行标志与位置参数，避免把 --wiki-dir / --force 等标志误识别为位置参数
 */
function parseCommandArgs(rawArgs) { /* implementation omitted */ }

// 支持类似 `npx zhifangsi --antigravity` 或 `npx zhifangsi --global --antigravity` 的直接标志调用
if (
  command.startsWith('-') &&
  (args.includes('--antigravity') ||
    args.includes('--vscode') ||
    args.includes('--qoder') ||
    args.includes('--cursor') ||
    args.includes('--claude') ||
    args.includes('--all') ||
    args.includes('--uninstall') ||
    args.includes('-u'))
) { /* implementation omitted */ }

async function main() { /* implementation omitted */ }

main().catch((err) => { /* implementation omitted */ })
```
