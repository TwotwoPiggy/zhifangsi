# Subsystem Architecture: scripts

Contains 3 modules from directory `scripts`.

**Metrics:** 3 modules, 1048 raw lines → 170 skeleton lines (84% token reduction).

## Modules & Components

### `scripts/codebase-prep.mjs`
*Language: javascript | Lines: 56 (original: 403)*

```javascript
#!/usr/bin/env node
/**
 * Codebase Preparation & Skeletonization CLI
 *
 * Scans a code repository, filters out noise, extracts architectural skeletons
 * (interfaces, types, class/function signatures, docstrings), and produces
 * high-density Markdown sources ready to be ingested into LLM Wiki.
 *
 * Usage:
 *   node scripts/codebase-prep.mjs <repo-path> [options]
 *
 * Options:
 *   --output <dir>       Target output directory (default: <repo-path>/raw/sources/codebase)
 *   --max-lines <n>      Max lines per source file before truncation (default: 500)
 *   --help               Show this help message
 */

import fs from "node:fs"
import path from "node:path"

const DEFAULT_IGNORED = [
  /^[.](git|svn|hg|github|vscode|idea)($|[\\/])/i,
  /(^|[\\/])(node_modules|dist|build|target|out|coverage|__pycache__|[.]next|[.]nuxt|venv|[.]venv|env)[\\/]/i,
  /(^|[\\/])(package-lock[.]json|yarn[.]lock|pnpm-lock[.]yaml|cargo[.]lock|poetry[.]lock|composer[.]lock)$/i,
  /[.](min[.]js|min[.]css|map|bundle[.]js|d[.]ts[.]map)$/i,
  /[.](png|jpg|jpeg|gif|webp|svg|ico|pdf|zip|tar|gz|exe|dll|dylib|so|bin|woff|woff2|ttf|eot)$/i,
]

const EXT_LANG_MAP = {
  ".ts": "typescript",
  ".tsx": "typescript",
  ".js": "javascript",
  ".jsx": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".py": "python",
  ".rs": "rust",
  ".go": "go",
  ".java": "java",
  ".c": "c",
  ".cpp": "cpp",
  ".h": "c",
  ".hpp": "cpp",
  ".cs": "csharp",
  ".php": "php",
  ".swift": "swift",
  ".kt": "kotlin",
  ".sql": "sql",
  ".sh": "bash",
}

function shouldIgnore(relPath) { /* implementation omitted */ }

function isPreservedOpening(trimmedStmt) { /* implementation omitted */ }

function stripBraces(code) { /* implementation omitted */ }
```

### `scripts/install-antigravity.mjs`
*Language: javascript | Lines: 59 (original: 545)*

```javascript
#!/usr/bin/env node

// 职方司 (zhifangsi) - 跨环境安装与配置集成器 (支持 NPM 全局 / npx / 本地源码)
//
// 作用：
// 1. 注册 Antigravity 核心技能与子技能 -> ~/.gemini/antigravity/skills/
// 2. 注入 Antigravity MCP Server 配置 -> ~/.gemini/config/mcp_config.json 与 ~/.gemini/antigravity/mcp_config.json
// 3. 注册 Antigravity MCP 延迟加载工具架构 -> ~/.gemini/antigravity/mcp/zhifangsi/
// 4. 可选支持注入本地项目 IDE 配置 (--vscode / --qoder / --cursor / --claude) 及一键卸载 (--uninstall)

import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..')

function getPackageVersion() { /* implementation omitted */ }

const TOOL_DEFINITIONS = [
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
  { /* implementation omitted */ },
]

const INSTRUCTIONS_CONTENT = `# 兵部职方司 (Zhifangsi) MCP 工具使用指南

职方司为代码库战略舆图与架构自愈引擎，专精于代码库静态拓扑、核心关隘识别与架构不变量守则核验。支持默认原位（\`<repo>/wiki\`）与集中外置双存储模式。

## 核心工具使用时机
0. **跨项目 L1 路由寻址（Super-agent Router 层）**：调用 \`zhifangsi_repos\` 仅检索轻量项目名片以定位目标 Repo 与 Wiki 路径，绝不预加载各 Repo 完整 Wiki。
1. **一键初始化与接入 LLM Wiki**：调用 \`zhifangsi_init\` 一站式完成 \`schema.md\`/\`wiki/\` 初始化、AST 模块聚类建档、代码骨架源预处理与 LLM Wiki 桌面端探测同步。
2. **全局架构探索**：调用 \`zhifangsi_map\` 快速测绘工程全景，获取 PageRank 权重最高的枢纽文件、循环依赖预警、已注册模块与守则状态。
3. **存量工程冷启动建档**：调用 \`zhifangsi_bootstrap\` 单独基于 AST 目录拓扑生成或刷新 \`wiki/modules/*.md\` 模块档案。
4. **局部邻域高密骨架（Inline & Spill）**：调用 \`zhifangsi_skeleton\` 传入 \`target\` 获取目标文件/模块骨架与 1 跳邻居契约，节省 85%+ Token。
5. **变更爆炸半径与防撞车评估**：修改代码前调用 \`zhifangsi_impact\` 传入拟改文件，获取波及模块、需回归测试的业务流及 Top Hub 高危预警。
6. **重构与边界守则校验**：修改或提交前调用 \`zhifangsi_check_invariants\` 拦截跨层越权调用、循环依赖与 Wiki 舆图失真。
7. **模块深入洞察**：调用 \`zhifangsi_module_info\` 查看特定模块的导出 API 契约与上下游影响闭包。
8. **业务流水线时序**：调用 \`zhifangsi_workflow_trace\` 追踪多步骤调用链。
9. **架构知识与符号检索**：调用 \`zhifangsi_search\` 在架构 Wiki 与 AST 导出符号表中混合检索。
`

export function runInstaller(rawArgs = []) { /* implementation omitted */ }

// 当直接作为脚本执行时立即运行
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase()
if (isMain) { /* implementation omitted */ }
```

### `scripts/release.mjs`
*Language: javascript | Lines: 55 (original: 100)*

```javascript
#!/usr/bin/env node

import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'

/**
 * 【兵部职方司 (zhifangsi)】自动版本升级、构建、打 Tag 与 NPM 发布脚本
 * 支持 Dry-Run 预演模式，确保发布前 100% 安全
 */

const rootDir = process.cwd()
const pkgPath = path.join(rootDir, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))

const args = process.argv.slice(2)
const isDryRun = args.includes('--dry-run') || args.includes('-d')
const releaseType = args.find((a) => !a.startsWith('-')) || 'patch'

console.log(`\n🚀 【兵部职方司 (zhifangsi)】自动化发布流水线启动...`)
console.log(`📦 当前版本: v${pkg.version}`)
console.log(`🎯 目标发布类型: ${releaseType} ${isDryRun ? '(🧪 Dry-Run 预演模式 - 不做正式发布)' : ''}\n`)

// 1. 计算新版本号
const newVersion = calculateNewVersion(pkg.version, releaseType)
console.log(`✨ 即将升级到版本: v${newVersion}`)

// 2. 运行编译、单元测试与 CLI 自检
console.log(`🧪 正在执行 TypeScript 编译、单元测试与 CLI 自检...`)
try { /* implementation omitted */ } catch (err) { /* implementation omitted */ }

// 3. Dry-Run 模式只做预发布验证
if (isDryRun) { /* implementation omitted */ }

// 4. 更新 package.json
pkg.version = newVersion
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8')
console.log(`📝 已更新 package.json 版本号 ➔ ${newVersion}`)

// 5. Git 提交与打 Tag
try { /* implementation omitted */ } catch (err) { /* implementation omitted */ }

// 6. 发布到 NPM Registry
console.log(`\n📦 正在发布至 NPM 官方源 (npm publish --access public)...`)
try { /* implementation omitted */ } catch (err) { /* implementation omitted */ }

function calculateNewVersion(current, type) {
  if (/^\d+\.\d+\.\d+/.test(type)) return type
  const parts = current.split('.').map((n) => parseInt(n, 10))
  if (type === 'major') {
    return `${parts[0] + 1}.0.0`
  } else if (type === 'minor') {
    return `${parts[0]}.${parts[1] + 1}.0`
  } else { /* implementation omitted */ }
}
```
