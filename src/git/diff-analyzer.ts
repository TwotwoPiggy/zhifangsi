import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'
import { resolveStoragePaths, type StorageResolveOptions } from '../config/storage.js'
import { buildWorkspaceGraph, analyzeChangeImpact } from '../mcp/helpers.js'
import { loadInvariantsFromWorkspace, checkInvariants } from '../invariants/checker.js'
import type { InvariantViolation } from '../invariants/types.js'

export interface ModuleDriftItem {
  module: string
  wikiPath: string
  undocumentedExports: string[]
}

export interface DiffDriftReport {
  repoRoot: string
  canonicalRepoRoot: string
  wikiDir: string
  baseRef: string
  gitAvailable: boolean
  changedFiles: string[]
  changedCodeFiles: string[]
  dirtyModules: string[]
  driftItems: ModuleDriftItem[]
  hasDrift: boolean
  blockingViolations: InvariantViolation[]
  touchedCycles: string[][]
  touchedTopHubs: Array<{ filePath: string; rankIndex: number; scorePercent: string }>
  affectedWorkflows: string[]
  needsAttention: boolean
}

const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.rs', '.go', '.java', '.cs'])

function normalizeRel(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\//, '')
}

export function collectGitChangedFiles(
  rootDir: string,
  baseRef = 'HEAD~1'
): { baseRef: string; files: string[]; gitAvailable: boolean } {
  const files = new Set<string>()
  let gitAvailable = false

  try {
    const out = execFileSync('git', ['diff', '--name-only', baseRef, 'HEAD'], {
      cwd: rootDir,
      encoding: 'utf-8',
      timeout: 5000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    gitAvailable = true
    for (const line of out.split(/\r?\n/)) {
      const clean = normalizeRel(line.trim())
      if (clean) files.add(clean)
    }
  } catch {
    // Fallback to uncommitted working-tree changes when baseRef (e.g. HEAD~1 on initial commit) is unavailable
    try {
      const statusOut = execFileSync('git', ['status', '--porcelain'], {
        cwd: rootDir,
        encoding: 'utf-8',
        timeout: 5000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      gitAvailable = true
      for (const rawLine of statusOut.split(/\r?\n/)) {
        if (rawLine.length < 4) continue
        const rel = normalizeRel(rawLine.slice(3).trim().replace(/^"(.*)"$/, '$1'))
        if (rel) files.add(rel)
      }
    } catch {
      return { baseRef, files: [], gitAvailable: false }
    }
  }

  return { baseRef, files: [...files].sort(), gitAvailable }
}

/**
 * 增量 Git-Diff 失真与关防快速巡检：
 * 识别变动代码是否导致导出 API 契约未同步至 wiki/modules/*.md (Wiki Drift)，
 * 以及是否引入阻断级关防守则违规或循环依赖。
 */
export function analyzeDiffDrift(
  rootDir: string,
  options: StorageResolveOptions & { baseRef?: string; changedFiles?: string[] } = {}
): DiffDriftReport {
  const baseRef = options.baseRef || 'HEAD~1'
  const storage = resolveStoragePaths(rootDir, options)
  const collected = options.changedFiles
    ? { baseRef, files: options.changedFiles.map(normalizeRel), gitAvailable: true }
    : collectGitChangedFiles(rootDir, baseRef)

  const changedCodeFiles = collected.files.filter((f) => CODE_EXTENSIONS.has(path.extname(f).toLowerCase()))

  if (changedCodeFiles.length === 0) {
    return {
      repoRoot: storage.repoRoot,
      canonicalRepoRoot: storage.canonicalRepoRoot,
      wikiDir: storage.wikiDir,
      baseRef,
      gitAvailable: collected.gitAvailable,
      changedFiles: collected.files,
      changedCodeFiles: [],
      dirtyModules: [],
      driftItems: [],
      hasDrift: false,
      blockingViolations: [],
      touchedCycles: [],
      touchedTopHubs: [],
      affectedWorkflows: [],
      needsAttention: false,
    }
  }

  const graph = buildWorkspaceGraph(rootDir)
  const analysis = graph.analyze()
  const impact = analyzeChangeImpact(rootDir, changedCodeFiles, graph, { wikiDir: storage.wikiDir })

  // Check whether exported symbols in changed files are documented in wiki/modules/<mod>.md
  const driftItems: ModuleDriftItem[] = []
  const modulesDir = path.join(storage.wikiDir, 'modules')
  if (fs.existsSync(modulesDir)) {
    const changedSet = new Set(changedCodeFiles.map((f) => f.toLowerCase()))
    for (const modSlug of impact.affectedModules) {
      const modWikiPath = path.join(modulesDir, `${modSlug}.md`)
      if (!fs.existsSync(modWikiPath)) continue
      try {
        const wikiText = fs.readFileSync(modWikiPath, 'utf-8')
        const modFiles = graph.resolveModuleFiles(modSlug)
        const undocumented = new Set<string>()
        for (const mf of modFiles) {
          if (!changedSet.has(mf.toLowerCase())) continue
          const info = graph.getFileInfo(mf)
          for (const exp of info?.exports ?? []) {
            if (exp.name && exp.name.length >= 2 && !wikiText.includes(exp.name)) {
              undocumented.add(exp.name)
            }
          }
        }
        if (undocumented.size > 0) {
          driftItems.push({
            module: modSlug,
            wikiPath: modWikiPath,
            undocumentedExports: [...undocumented].sort(),
          })
        }
      } catch {
        // ignore unreadable wiki file
      }
    }
  }

  const invariants = loadInvariantsFromWorkspace(rootDir, { wikiDir: storage.wikiDir })
  const checkReport = checkInvariants(invariants, graph, { rootDir, wikiDir: storage.wikiDir })
  const blockingViolations = checkReport.violations.filter((v) => v.severity === 'error')

  const changedLower = new Set(changedCodeFiles.map((f) => f.toLowerCase()))
  const touchedCycles = analysis.circularDependencies.filter((cycle) =>
    cycle.some((node) => changedLower.has(node.toLowerCase()))
  )

  const hasDrift = driftItems.length > 0
  const needsAttention = hasDrift || blockingViolations.length > 0 || touchedCycles.length > 0

  return {
    repoRoot: storage.repoRoot,
    canonicalRepoRoot: storage.canonicalRepoRoot,
    wikiDir: storage.wikiDir,
    baseRef,
    gitAvailable: collected.gitAvailable,
    changedFiles: collected.files,
    changedCodeFiles,
    dirtyModules: impact.affectedModules,
    driftItems,
    hasDrift,
    blockingViolations,
    touchedCycles,
    touchedTopHubs: impact.touchedTopHubs,
    affectedWorkflows: impact.affectedWorkflows,
    needsAttention,
  }
}

export function formatDiffDriftReport(report: DiffDriftReport): string {
  const lines: string[] = [
    `# 职方司 Git-Diff 增量失真与关防巡检报告`,
    `- **基准引用**: \`${report.baseRef}\` | **变动源码文件**: ${report.changedCodeFiles.length} | **波及模块**: ${report.dirtyModules.length}`,
    `- **状态**: ${report.needsAttention ? '⚠ 检测到架构失真或违规，建议增量自愈' : '✔ 架构契约与关防无漂移'}`,
  ]
  if (report.driftItems.length > 0) {
    lines.push(`\n## Wiki 导出契约失真 (${report.driftItems.length})`)
    for (const d of report.driftItems) {
      lines.push(`- **[[modules/${d.module}]]** (\`${d.wikiPath}\`): 未归档导出符号 ${d.undocumentedExports.map((e) => `\`${e}\``).join(', ')}`)
    }
  }
  if (report.blockingViolations.length > 0) {
    lines.push(`\n## 阻断级关防违规 (${report.blockingViolations.length})`)
    for (const v of report.blockingViolations) {
      lines.push(`- [${v.invariantId}] \`${v.sourceFile}${v.line ? `:${v.line}` : ''}\`: ${v.message}`)
    }
  }
  if (report.touchedCycles.length > 0) {
    lines.push(`\n## 触及循环依赖 (${report.touchedCycles.length})`)
    for (const c of report.touchedCycles) {
      lines.push(`- \`${c.join(' -> ')}\``)
    }
  }
  return lines.join('\n')
}
