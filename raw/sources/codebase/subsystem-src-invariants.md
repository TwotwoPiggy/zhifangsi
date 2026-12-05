# Subsystem Architecture: src-invariants

Contains 3 modules from directory `src-invariants`.

**Metrics:** 3 modules, 925 raw lines → 136 skeleton lines (85% token reduction).

## Modules & Components

### `src/invariants/checker.ts`
*Language: typescript | Lines: 15 (original: 434)*

```typescript
import * as fs from 'fs'
import * as path from 'path'
import type { DependencyGraph } from '../ast/dependency-graph.js'
import { resolveStoragePaths, type StorageResolveOptions } from '../config/storage.js'
import { extractFrontmatter, parseInvariantFile } from './parser.js'
import type {
  InvariantCheckReport,
  InvariantDefinition,
  InvariantViolation,
} from './types.js'

/**
 * 转换 Glob 通配符为正则表达式
 */
export function globToRegex(glob: string): RegExp { /* implementation omitted */ }
```

### `src/invariants/parser.ts`
*Language: typescript | Lines: 23 (original: 387)*

```typescript
import * as path from 'path'
import type {
  InvariantConstraint,
  InvariantDefinition,
  InvariantSeverity,
  InvariantStatus,
} from './types.js'

/**
 * 剥离并解析 Markdown 文件的 YAML Frontmatter
 */
export function extractFrontmatter(content: string): { /* implementation omitted */ } { /* implementation omitted */ }

/**
 * 轻量且健壮的 YAML 解析器（零第三方依赖）
 * 支持键值对、嵌套列表、单多行字符串、内联列表/对象
 */
export function parseSimpleYaml(yamlText: string): Record<string, any> { /* implementation omitted */ }

/**
 * 解析 YAML 标量或内联 JSON 结构
 */
function parseYamlValue(val: string): any { /* implementation omitted */ }
```

### `src/invariants/types.ts`
*Language: typescript | Lines: 98 (original: 104)*

```typescript
/**
 * 职方司 (zhifangsi) - 关防守则与架构不变量类型定义
 */

export type InvariantSeverity = 'error' | 'warning'
export type InvariantStatus = 'active' | 'draft'

/**
 * 禁止导入约束：匹配 from 模式的文件禁止导入匹配 disallowed 模式的任何模块
 */
export interface DenyImportConstraint {
  type: 'deny_import'
  from: string
  disallowed: string[]
  message?: string
}

/**
 * 限制仅允许导入约束：匹配 from 模式的文件只能导入匹配 allowed 列表中的模块
 */
export interface AllowOnlyConstraint {
  type: 'allow_only'
  from: string
  allowed: string[]
  message?: string
}

/**
 * 模块隔离约束：匹配 module 模式的私有模块仅允许被 allowFrom 列表中的文件导入
 */
export interface IsolatedModuleConstraint {
  type: 'isolated_module'
  module: string
  allowFrom: string[]
  message?: string
}

/**
 * 禁止循环依赖约束：匹配 scope 模式（缺省为全库 **）的文件之间禁止出现循环依赖环
 */
export interface NoCircularDependencyConstraint {
  type: 'no_circular_dependency'
  scope?: string
  message?: string
}

export type InvariantConstraint =
  | DenyImportConstraint
  | AllowOnlyConstraint
  | IsolatedModuleConstraint
  | NoCircularDependencyConstraint

/**
 * 关防守则实体定义（对应 wiki/invariants/*.md 文档）
 */
export interface InvariantDefinition {
  id: string
  type: 'invariant'
  title: string
  severity: InvariantSeverity
  status?: InvariantStatus
  description?: string
  rules: string[]
  affected_modules?: string[]
  constraints: InvariantConstraint[]
  filePath?: string
  content?: string
}

/**
 * 关防守则违规记录
 */
export interface InvariantViolation {
  invariantId: string
  invariantTitle: string
  severity: InvariantSeverity
  status?: InvariantStatus
  sourceFile: string
  targetImport: string
  resolvedTarget?: string
  line?: number
  message: string
  ruleDescription?: string
}

/**
 * 关防守则合规巡检报告
 */
export interface InvariantCheckReport {
  passed: boolean
  totalInvariants: number
  totalFilesChecked: number
  totalViolations: number
  violations: InvariantViolation[]
  draftViolations?: InvariantViolation[]
  driftWarnings?: string[]
  summary: { /* implementation omitted */ }
}
```
