# Subsystem Architecture: test

Contains 6 modules from directory `test`.

**Metrics:** 6 modules, 1131 raw lines → 84 skeleton lines (93% token reduction).

## Modules & Components

### `test/ast-engine.test.ts`
*Language: typescript | Lines: 13 (original: 168)*

```typescript
import { describe, expect, it } from 'vitest'
import {
  parseSourceFileAst,
  parseTsJsAst,
  parsePythonAst,
  parseRustAst,
  resolveRelativeImport,
} from '../src/ast/parser'
import { DependencyGraph } from '../src/ast/dependency-graph'

describe('AST Engine - Parser', () => { /* implementation omitted */ })

describe('AST Engine - DependencyGraph & PageRank', () => { /* implementation omitted */ })
```

### `test/bridge.test.ts`
*Language: typescript | Lines: 4 (original: 51)*

```typescript
import { describe, expect, it, vi } from 'vitest'
import { LLMWikiBridge } from '../src/bridge/client'

describe('Zhifangsi - LLMWikiBridge', () => { /* implementation omitted */ })
```

### `test/init.test.ts`
*Language: typescript | Lines: 9 (original: 203)*

```typescript
import { describe, expect, it, afterEach } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import { initWikiProject, prepareCodebaseSources } from '../src/init/scaffold.js'
import { onboardWikiWorkspace, formatOnboardReport } from '../src/mcp/onboard.js'
import type { LLMWikiBridge } from '../src/bridge/client.js'

describe('initWikiProject', () => { /* implementation omitted */ })
```

### `test/invariants.test.ts`
*Language: typescript | Lines: 24 (original: 315)*

```typescript
import { describe, expect, it } from 'vitest'
import {
  extractFrontmatter,
  parseSimpleYaml,
  inferConstraintsFromRules,
  parseInvariantFile,
} from '../src/invariants/parser.js'
import {
  matchPathGlob,
  checkInvariants,
  formatInvariantReport,
} from '../src/invariants/checker.js'
import { DependencyGraph } from '../src/ast/dependency-graph.js'
import { parseSourceFileAst } from '../src/ast/parser.js'
import type { InvariantDefinition } from '../src/invariants/types.js'
import { createZhifangsiMcpServer } from '../src/mcp/server.js'

describe('Invariants Parser & Frontmatter', () => { /* implementation omitted */ })

describe('Glob Path Matching', () => { /* implementation omitted */ })

describe('Invariants Static Verification Engine', () => { /* implementation omitted */ })

describe('MCP Server Integration - zhifangsi_check_invariants', () => { /* implementation omitted */ })
```

### `test/mcp-server.test.ts`
*Language: typescript | Lines: 15 (original: 143)*

```typescript
import { describe, expect, it } from 'vitest'
import { createZhifangsiMcpServer } from '../src/mcp/server'
import { LLMWikiBridge } from '../src/bridge/client'
import {
  buildWorkspaceGraph,
  searchLocalWorkspace,
  generateNeighborhoodSkeleton,
  analyzeChangeImpact,
} from '../src/mcp/helpers'
import { parseSourceFileAst, resolveWorkspaceImport } from '../src/ast/parser'
import { DependencyGraph } from '../src/ast/dependency-graph'
import { checkInvariants } from '../src/invariants/checker'
import type { InvariantDefinition } from '../src/invariants/types'

describe('Zhifangsi MCP Server & Tools', () => { /* implementation omitted */ })
```

### `test/storage-config.test.ts`
*Language: typescript | Lines: 19 (original: 251)*

```typescript
import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import {
  resolveStoragePaths,
  saveGlobalConfig,
  loadGlobalConfig,
  setRepoOverride,
  unsetRepoOverride,
  loadRepoRegistry,
  searchRepoRegistry,
} from '../src/config/storage.js'
import { initWikiProject, bootstrapWikiModules } from '../src/init/scaffold.js'
import { buildWorkspaceGraph, formatZhifangsiMap, searchLocalWorkspace, analyzeChangeImpact } from '../src/mcp/helpers.js'
import { loadInvariantsFromWorkspace, checkInvariants } from '../src/invariants/checker.js'
import { createZhifangsiMcpServer } from '../src/mcp/server.js'

describe('Storage Configuration: Default Local + Centralized External Vault', () => { /* implementation omitted */ })
```
