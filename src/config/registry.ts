import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import {
  expandHomePath,
  getDefaultHomeDir,
  loadGlobalConfig,
  loadProjectConfig,
  normalizeRepoKey,
  type ResolvedStoragePaths,
  type StorageMode,
} from './storage.js'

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

/**
 * 读取 L1 全局跨项目路由注册表 (<vaultDir>/registry.json)
 */
export function loadRepoRegistry(vaultDir?: string): RepoRegistry {
  const effectiveVault = vaultDir ? path.resolve(expandHomePath(vaultDir)) : loadGlobalConfig().vaultDir
  const envVault = !vaultDir && process.env.ZHIFANGSI_VAULT_DIR
    ? path.resolve(expandHomePath(process.env.ZHIFANGSI_VAULT_DIR))
    : undefined
  const targetVault = envVault || effectiveVault
  const registryPath = path.join(targetVault, 'registry.json')

  const empty: RepoRegistry = {
    version: 1,
    updatedAt: new Date().toISOString(),
    repos: [],
  }

  if (!fs.existsSync(registryPath)) {
    return empty
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(registryPath, 'utf-8'))
    if (!parsed || !Array.isArray(parsed.repos)) return empty
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : empty.updatedAt,
      repos: parsed.repos,
    }
  } catch {
    return empty
  }
}

function listMarkdownSlugs(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) return []
  try {
    return fs
      .readdirSync(dirPath)
      .filter((f) => f.endsWith('.md'))
      .map((f) => f.replace(/\.md$/, ''))
      .sort()
  } catch {
    return []
  }
}

function extractSummaryFromWorkspace(repoRoot: string, storageRoot: string): {
  name: string
  summary?: string
  techStack?: string
} {
  let name = path.basename(repoRoot)
  let summary: string | undefined
  let techStack: string | undefined

  const pkgPath = path.join(repoRoot, 'package.json')
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
      if (typeof pkg.name === 'string' && pkg.name.trim()) name = pkg.name.trim()
      if (typeof pkg.description === 'string' && pkg.description.trim()) {
        summary = pkg.description.trim()
      }
    } catch {
      // ignore
    }
  }

  const purposePath = path.join(storageRoot, 'purpose.md')
  if (fs.existsSync(purposePath)) {
    try {
      const content = fs.readFileSync(purposePath, 'utf-8')
      const stackMatch = content.match(/\*\*主要技术栈\*\*:\s*(.+)/)
      if (stackMatch && stackMatch[1].trim()) {
        techStack = stackMatch[1].trim()
      }
      if (!summary) {
        const missionMatch = content.match(/-\s*核心使命[:：]\s*(.+)/)
        if (missionMatch && missionMatch[1].trim()) {
          summary = missionMatch[1].trim()
        }
      }
    } catch {
      // ignore
    }
  }

  const projectCfg = loadProjectConfig(repoRoot)
  if (projectCfg?.summary) {
    summary = projectCfg.summary
  }

  return { name, summary, techStack }
}

function isInsideSystemTempDir(targetPath: string): boolean {
  const normTarget = normalizeRepoKey(targetPath)
  const normTmp = normalizeRepoKey(os.tmpdir())
  return normTarget === normTmp || normTarget.startsWith(normTmp + '/')
}

/**
 * 写入或更新目标项目在 L1 全局路由注册表中的轻量名片（供多仓路由快速定位 Repo）
 */
export function upsertRepoRegistry(
  storage: ResolvedStoragePaths,
  meta: Partial<Pick<RepoRegistryEntry, 'name' | 'techStack' | 'summary' | 'keywords'>> = {},
  options: { force?: boolean } = {}
): RepoRegistryEntry | null {
  const defaultVault = path.join(getDefaultHomeDir(), 'vault')
  if (
    !options.force &&
    normalizeRepoKey(storage.vaultDir) === normalizeRepoKey(defaultVault) &&
    (Boolean(process.env.VITEST) || isInsideSystemTempDir(storage.repoRoot))
  ) {
    return null
  }

  const registryRepoPath = storage.canonicalRepoRoot || storage.repoRoot
  const extracted = extractSummaryFromWorkspace(registryRepoPath, storage.storageRoot)
  const projectCfg = loadProjectConfig(registryRepoPath)
  const modules = listMarkdownSlugs(path.join(storage.wikiDir, 'modules'))
  const workflows = listMarkdownSlugs(path.join(storage.wikiDir, 'workflows'))
  const invariants = listMarkdownSlugs(path.join(storage.wikiDir, 'invariants'))

  const keywords = Array.from(
    new Set([
      ...(meta.keywords || []),
      ...(projectCfg?.keywords || []),
      ...modules,
      ...workflows,
    ])
  ).slice(0, 30)

  const entry: RepoRegistryEntry = {
    slug: storage.slug,
    name: meta.name || extracted.name || storage.slug,
    repoPath: registryRepoPath,
    storageRoot: storage.storageRoot,
    wikiDir: storage.wikiDir,
    storageMode: storage.mode,
    techStack: meta.techStack || extracted.techStack,
    summary: meta.summary || extracted.summary,
    modules,
    workflows,
    invariants,
    keywords,
    updatedAt: new Date().toISOString(),
  }

  const registry = loadRepoRegistry(storage.vaultDir)
  const targetKey = normalizeRepoKey(registryRepoPath)
  const idx = registry.repos.findIndex((r) => normalizeRepoKey(r.repoPath) === targetKey)
  if (idx >= 0) {
    registry.repos[idx] = entry
  } else {
    registry.repos.push(entry)
  }
  registry.updatedAt = new Date().toISOString()

  fs.mkdirSync(path.dirname(storage.registryPath), { recursive: true })
  fs.writeFileSync(storage.registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf-8')
  return entry
}

/**
 * 检索 L1 全局项目注册表（仅返回各项目轻量名片，不加载 L2 完整 Wiki）
 */
export function searchRepoRegistry(query?: string, vaultDir?: string): RepoRegistryEntry[] {
  const registry = loadRepoRegistry(vaultDir)
  if (!query || !query.trim()) {
    return registry.repos
  }

  const terms = query
    .toLowerCase()
    .split(/[\s,.;/|]+/)
    .map((t) => t.trim())
    .filter(Boolean)

  if (terms.length === 0) return registry.repos

  const scored = registry.repos
    .map((entry) => {
      let score = 0
      const slug = entry.slug.toLowerCase()
      const name = entry.name.toLowerCase()
      const summary = (entry.summary || '').toLowerCase()
      const stack = (entry.techStack || '').toLowerCase()
      const repoPath = entry.repoPath.toLowerCase()
      const keywords = (entry.keywords || []).join(' ').toLowerCase()
      const modules = (entry.modules || []).join(' ').toLowerCase()
      const workflows = (entry.workflows || []).join(' ').toLowerCase()

      for (const term of terms) {
        if (slug === term || name === term) score += 20
        else if (slug.includes(term) || name.includes(term)) score += 12
        if (modules.includes(term) || workflows.includes(term)) score += 8
        if (keywords.includes(term)) score += 6
        if (summary.includes(term)) score += 5
        if (stack.includes(term) || repoPath.includes(term)) score += 3
      }
      return { entry, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  return scored.map((item) => item.entry)
}

export function formatRepoRegistryReport(
  entries: RepoRegistryEntry[],
  options: { query?: string; vaultDir?: string; storageMode?: StorageMode } = {}
): string {
  const lines: string[] = []
  lines.push('# 职方司 L1 跨项目路由注册表 (Repo Registry)')
  const modeLabel = options.storageMode
    ? options.storageMode === 'centralized'
      ? '集中外置 (centralized)'
      : '原位本地 (local)'
    : undefined
  const metaParts = [
    modeLabel ? `默认模式: ${modeLabel}` : null,
    options.vaultDir ? `Vault: \`${options.vaultDir}\`` : null,
    options.query ? `检索词: \`${options.query}\`` : null,
    `命中项目数: ${entries.length}`,
  ].filter(Boolean)
  lines.push(`> ${metaParts.join(' | ')}\n`)

  if (entries.length === 0) {
    lines.push('*当前注册表暂无匹配项目。可在目标代码库运行 `zhifangsi init`、`zhifangsi bootstrap` 或 `zhifangsi map` 自动登记 L1 路由名片。*')
    return lines.join('\n')
  }

  for (const e of entries) {
    lines.push(`## \`${e.slug}\` — ${e.name}`)
    lines.push(`- **源码仓库 (Repo)**: \`${e.repoPath}\``)
    lines.push(`- **知识库 (Wiki)**: \`${e.wikiDir}\` (${e.storageMode})`)
    if (e.techStack) lines.push(`- **技术栈**: ${e.techStack}`)
    if (e.summary) lines.push(`- **职责摘要**: ${e.summary}`)
    if (e.modules && e.modules.length > 0) {
      lines.push(`- **已建档模块 (${e.modules.length})**: ${e.modules.slice(0, 12).map((m) => `\`${m}\``).join(', ')}`)
    }
    if (e.workflows && e.workflows.length > 0) {
      lines.push(`- **业务流水线 (${e.workflows.length})**: ${e.workflows.slice(0, 8).map((w) => `\`${w}\``).join(', ')}`)
    }
    if (e.invariants && e.invariants.length > 0) {
      lines.push(`- **关防守则 (${e.invariants.length})**: ${e.invariants.slice(0, 8).map((i) => `\`${i}\``).join(', ')}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}
