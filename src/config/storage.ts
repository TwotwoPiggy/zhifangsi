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
  canonicalRepoRoot: string
  storageRoot: string
  wikiDir: string
  mode: 'local' | 'centralized' | 'custom'
  source: StorageResolutionSource
  slug: string
  vaultDir: string
  registryPath: string
}

const PROJECT_CONFIG_FILE = '.zhifangsi.json'

/**
 * 规范化路径用于跨平台比较与键值查找（Windows 下大小写不敏感）
 */
export function normalizeRepoKey(targetPath: string): string {
  const resolved = path.resolve(targetPath).replace(/\\/g, '/').replace(/\/+$/, '')
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

/**
 * 展开开头的 ~ 为用户主目录
 */
export function expandHomePath(inputPath: string): string {
  if (!inputPath) return inputPath
  if (inputPath === '~') return os.homedir()
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(os.homedir(), inputPath.slice(2))
  }
  return inputPath
}

export function getDefaultHomeDir(): string {
  return path.join(os.homedir(), '.zhifangsi')
}

export function getDefaultConfigPath(): string {
  if (process.env.ZHIFANGSI_CONFIG_PATH) {
    return path.resolve(expandHomePath(process.env.ZHIFANGSI_CONFIG_PATH))
  }
  return path.join(getDefaultHomeDir(), 'config.json')
}

export function getDefaultVaultDir(): string {
  if (process.env.ZHIFANGSI_VAULT_DIR) {
    return path.resolve(expandHomePath(process.env.ZHIFANGSI_VAULT_DIR))
  }
  return path.join(getDefaultHomeDir(), 'vault')
}

export function getDefaultGlobalConfig(): ZhifangsiGlobalConfig {
  return {
    version: 1,
    storageMode: 'local',
    vaultDir: path.join(getDefaultHomeDir(), 'vault'),
    repoOverrides: {},
  }
}

/**
 * 读取全局配置 (~/.zhifangsi/config.json)。
 * 在 Vitest 运行且未显式指定 configPath / ZHIFANGSI_CONFIG_PATH 时，隔离宿主机真实配置以保证测试确定性。
 */
export function loadGlobalConfig(configPath?: string): ZhifangsiGlobalConfig {
  const defaults = getDefaultGlobalConfig()
  const isVitestIsolated =
    Boolean(process.env.VITEST) && !configPath && !process.env.ZHIFANGSI_CONFIG_PATH

  if (isVitestIsolated) {
    return defaults
  }

  const targetPath = configPath ? path.resolve(expandHomePath(configPath)) : getDefaultConfigPath()
  if (!fs.existsSync(targetPath)) {
    return defaults
  }

  try {
    const raw = JSON.parse(fs.readFileSync(targetPath, 'utf-8'))
    const storageMode: StorageMode = raw.storageMode === 'centralized' ? 'centralized' : 'local'
    const vaultDir =
      typeof raw.vaultDir === 'string' && raw.vaultDir.trim()
        ? path.resolve(expandHomePath(raw.vaultDir.trim()))
        : defaults.vaultDir

    const repoOverrides: Record<string, string> = {}
    if (raw.repoOverrides && typeof raw.repoOverrides === 'object') {
      for (const [k, v] of Object.entries(raw.repoOverrides)) {
        if (typeof v === 'string' && v.trim()) {
          repoOverrides[k] = v.trim()
        }
      }
    }

    return {
      version: typeof raw.version === 'number' ? raw.version : 1,
      storageMode,
      vaultDir,
      repoOverrides,
    }
  } catch {
    return defaults
  }
}

export function saveGlobalConfig(
  config: Partial<ZhifangsiGlobalConfig>,
  configPath?: string
): ZhifangsiGlobalConfig {
  const targetPath = configPath ? path.resolve(expandHomePath(configPath)) : getDefaultConfigPath()
  const existing = loadGlobalConfig(targetPath)
  const merged: ZhifangsiGlobalConfig = {
    version: 1,
    storageMode: config.storageMode ?? existing.storageMode,
    vaultDir: config.vaultDir
      ? path.resolve(expandHomePath(config.vaultDir))
      : existing.vaultDir,
    repoOverrides: config.repoOverrides ?? existing.repoOverrides,
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true })
  fs.writeFileSync(targetPath, JSON.stringify(merged, null, 2) + '\n', 'utf-8')
  return merged
}

export function resetGlobalConfig(configPath?: string): ZhifangsiGlobalConfig {
  const defaults = getDefaultGlobalConfig()
  return saveGlobalConfig(defaults, configPath)
}

export function setRepoOverride(
  repoDir: string,
  wikiDir: string,
  configPath?: string
): ZhifangsiGlobalConfig {
  const targetPath = configPath ? path.resolve(expandHomePath(configPath)) : getDefaultConfigPath()
  const existing = loadGlobalConfig(targetPath)
  const resolvedRepo = path.resolve(expandHomePath(repoDir))
  const resolvedWiki = path.resolve(expandHomePath(wikiDir))

  const nextOverrides: Record<string, string> = {}
  const targetKey = normalizeRepoKey(resolvedRepo)
  for (const [k, v] of Object.entries(existing.repoOverrides)) {
    if (normalizeRepoKey(k) !== targetKey) {
      nextOverrides[k] = v
    }
  }
  nextOverrides[resolvedRepo] = resolvedWiki

  return saveGlobalConfig({ repoOverrides: nextOverrides }, targetPath)
}

export function unsetRepoOverride(repoDir: string, configPath?: string): ZhifangsiGlobalConfig {
  const targetPath = configPath ? path.resolve(expandHomePath(configPath)) : getDefaultConfigPath()
  const existing = loadGlobalConfig(targetPath)
  const targetKey = normalizeRepoKey(path.resolve(expandHomePath(repoDir)))

  const nextOverrides: Record<string, string> = {}
  for (const [k, v] of Object.entries(existing.repoOverrides)) {
    if (normalizeRepoKey(k) !== targetKey) {
      nextOverrides[k] = v
    }
  }

  return saveGlobalConfig({ repoOverrides: nextOverrides }, targetPath)
}

/**
 * 读取项目根目录下的可选配置文件 .zhifangsi.json
 */
export function loadProjectConfig(repoDir: string): ZhifangsiProjectConfig | null {
  const configFile = path.join(path.resolve(repoDir), PROJECT_CONFIG_FILE)
  if (!fs.existsSync(configFile)) {
    return null
  }

  try {
    const raw = JSON.parse(fs.readFileSync(configFile, 'utf-8'))
    if (!raw || typeof raw !== 'object') return null
    return {
      storageMode:
        raw.storageMode === 'local' || raw.storageMode === 'centralized'
          ? raw.storageMode
          : undefined,
      wikiDir: typeof raw.wikiDir === 'string' && raw.wikiDir.trim() ? raw.wikiDir.trim() : undefined,
      storageRoot:
        typeof raw.storageRoot === 'string' && raw.storageRoot.trim()
          ? raw.storageRoot.trim()
          : undefined,
      slug: typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim() : undefined,
      summary: typeof raw.summary === 'string' && raw.summary.trim() ? raw.summary.trim() : undefined,
      keywords: Array.isArray(raw.keywords) ? raw.keywords.map(String) : undefined,
    }
  } catch {
    return null
  }
}

export function slugifyName(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || 'project'
}

function readRegisteredSlugPairs(vaultDir: string): Array<{ slug?: string; repoPath?: string }> {
  const registryPath = path.join(vaultDir, 'registry.json')
  if (!fs.existsSync(registryPath)) return []
  try {
    const parsed = JSON.parse(fs.readFileSync(registryPath, 'utf-8'))
    return Array.isArray(parsed?.repos) ? parsed.repos : []
  } catch {
    return []
  }
}

export function computeRepoSlug(
  repoRoot: string,
  vaultDir: string,
  preferredSlug?: string
): string {
  if (preferredSlug && preferredSlug.trim()) {
    return slugifyName(preferredSlug)
  }

  const normKey = normalizeRepoKey(repoRoot)
  const repos = readRegisteredSlugPairs(vaultDir)

  // 若已登记在 L1 注册表中，稳定复用原 slug
  const existing = repos.find((r) => r.repoPath && normalizeRepoKey(r.repoPath) === normKey)
  if (existing && existing.slug) {
    return existing.slug
  }

  const baseSlug = slugifyName(path.basename(repoRoot))

  // 若注册表或外置目录中已有其他不同路径的仓库占用该 slug，自动附加短哈希防重名覆盖
  const conflictingRegistryEntry = repos.find(
    (r) => r.slug === baseSlug && r.repoPath && normalizeRepoKey(r.repoPath) !== normKey
  )
  if (!conflictingRegistryEntry) {
    return baseSlug
  }

  const shortHash = crypto.createHash('sha1').update(normKey).digest('hex').slice(0, 6)
  return `${baseSlug}-${shortHash}`
}

function resolveCustomWikiPair(
  repoRoot: string,
  rawWikiDir: string
): { storageRoot: string; wikiDir: string } {
  const expanded = expandHomePath(rawWikiDir)
  const wikiDir = path.isAbsolute(expanded) ? path.resolve(expanded) : path.resolve(repoRoot, expanded)
  const storageRoot =
    path.basename(wikiDir).toLowerCase() === 'wiki' ? path.dirname(wikiDir) : wikiDir
  return { storageRoot, wikiDir }
}

/**
 * 解析目标目录的主仓库根路径：若目标位于 Git Worktree（`.git` 为指向 `.../.git/worktrees/<name>` 的文件），
 * 则通过 `commondir` 回溯主仓根路径用于计算 slug、外置 Vault 与覆盖映射；非 Worktree 或损坏时静默回退原路径。
 */
// @biz BIZ-20261205-01 [RULE-02]: Git worktree 回溯主仓解析外置 Vault 与覆盖配置，AST 扫描仍作用于当前 worktree
export function resolveCanonicalGitRoot(repoDir: string): string {
  const resolvedRepo = path.resolve(expandHomePath(repoDir))
  const dotGitPath = path.join(resolvedRepo, '.git')
  try {
    if (!fs.existsSync(dotGitPath)) return resolvedRepo
    const stat = fs.statSync(dotGitPath)
    if (!stat.isFile()) return resolvedRepo

    const content = fs.readFileSync(dotGitPath, 'utf-8')
    const match = content.match(/^\s*gitdir:\s*(.+?)\s*$/im)
    if (!match || !match[1]) return resolvedRepo

    const rawGitDir = match[1].trim()
    const gitDir = path.isAbsolute(rawGitDir)
      ? path.resolve(rawGitDir)
      : path.resolve(resolvedRepo, rawGitDir)

    let commonGitDir: string | undefined
    const commonDirFile = path.join(gitDir, 'commondir')
    if (fs.existsSync(commonDirFile) && fs.statSync(commonDirFile).isFile()) {
      const commonRel = fs.readFileSync(commonDirFile, 'utf-8').trim()
      if (commonRel) {
        commonGitDir = path.isAbsolute(commonRel)
          ? path.resolve(commonRel)
          : path.resolve(gitDir, commonRel)
      }
    }

    if (!commonGitDir) {
      const normGitDir = gitDir.replace(/\\/g, '/')
      const worktreeMatch = normGitDir.match(/^(.+\/\.git)\/worktrees\/[^/]+$/i)
      if (worktreeMatch && worktreeMatch[1]) {
        commonGitDir = path.resolve(worktreeMatch[1])
      }
    }

    if (!commonGitDir) return resolvedRepo
    if (path.basename(commonGitDir).toLowerCase() !== '.git') return resolvedRepo

    const mainRoot = path.dirname(commonGitDir)
    if (fs.existsSync(mainRoot) && fs.statSync(mainRoot).isDirectory()) {
      return mainRoot
    }
    return resolvedRepo
  } catch {
    return resolvedRepo
  }
}

/**
 * 解析目标代码库的知识库实际存储路径。
 *
 * 优先级（高 -> 低）：
 * 1. 显式参数 options.wikiDir / options.storageMode / options.vaultDir
 * 2. 环境变量 ZHIFANGSI_WIKI_DIR / ZHIFANGSI_STORAGE_MODE / ZHIFANGSI_VAULT_DIR
 * 3. 项目级配置 <repoRoot>/.zhifangsi.json（Worktree 无配置时回溯主仓）
 * 4. 全局配置 ~/.zhifangsi/config.json 的 repoOverrides（单仓库覆盖，支持 Worktree 回溯主仓）
 * 5. 全局配置 storageMode === 'centralized' -> <vaultDir>/repos/<slug>/wiki
 * 6. 默认回退：原位本地模式 <repoRoot>/wiki
 */
export function resolveStoragePaths(
  repoDir: string,
  options: StorageResolveOptions = {}
): ResolvedStoragePaths {
  const repoRoot = path.resolve(expandHomePath(repoDir))
  const canonicalRepoRoot = resolveCanonicalGitRoot(repoRoot)
  const globalCfg = loadGlobalConfig(options.configPath)
  const projectCfg =
    loadProjectConfig(repoRoot) ||
    (canonicalRepoRoot !== repoRoot ? loadProjectConfig(canonicalRepoRoot) : null)

  const envVaultDir = process.env.ZHIFANGSI_VAULT_DIR
    ? path.resolve(expandHomePath(process.env.ZHIFANGSI_VAULT_DIR))
    : undefined
  const vaultDir = options.vaultDir
    ? path.resolve(expandHomePath(options.vaultDir))
    : envVaultDir || globalCfg.vaultDir
  const registryPath = path.join(vaultDir, 'registry.json')
  const slug = computeRepoSlug(canonicalRepoRoot, vaultDir, projectCfg?.slug)

  // 1a. 显式 wikiDir
  if (options.wikiDir && options.wikiDir.trim()) {
    const { storageRoot, wikiDir } = resolveCustomWikiPair(repoRoot, options.wikiDir.trim())
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot,
      wikiDir,
      mode: 'custom',
      source: 'explicit',
      slug,
      vaultDir,
      registryPath,
    }
  }

  // 1b. 显式 storageMode 或显式 vaultDir
  if (options.storageMode === 'centralized' || (!options.storageMode && options.vaultDir)) {
    const storageRoot = path.join(vaultDir, 'repos', slug)
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot,
      wikiDir: path.join(storageRoot, 'wiki'),
      mode: 'centralized',
      source: 'explicit',
      slug,
      vaultDir,
      registryPath,
    }
  }
  if (options.storageMode === 'local') {
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot: repoRoot,
      wikiDir: path.join(repoRoot, 'wiki'),
      mode: 'local',
      source: 'explicit',
      slug,
      vaultDir,
      registryPath,
    }
  }

  // 2a. 环境变量 ZHIFANGSI_WIKI_DIR
  if (process.env.ZHIFANGSI_WIKI_DIR && process.env.ZHIFANGSI_WIKI_DIR.trim()) {
    const { storageRoot, wikiDir } = resolveCustomWikiPair(
      repoRoot,
      process.env.ZHIFANGSI_WIKI_DIR.trim()
    )
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot,
      wikiDir,
      mode: 'custom',
      source: 'env',
      slug,
      vaultDir,
      registryPath,
    }
  }

  // 2b. 环境变量 ZHIFANGSI_STORAGE_MODE / ZHIFANGSI_VAULT_DIR
  const envMode = process.env.ZHIFANGSI_STORAGE_MODE?.trim().toLowerCase()
  if (envMode === 'centralized' || (!envMode && envVaultDir)) {
    const storageRoot = path.join(vaultDir, 'repos', slug)
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot,
      wikiDir: path.join(storageRoot, 'wiki'),
      mode: 'centralized',
      source: 'env',
      slug,
      vaultDir,
      registryPath,
    }
  }
  if (envMode === 'local') {
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot: repoRoot,
      wikiDir: path.join(repoRoot, 'wiki'),
      mode: 'local',
      source: 'env',
      slug,
      vaultDir,
      registryPath,
    }
  }

  // 3. 项目级配置 .zhifangsi.json
  if (projectCfg) {
    if (projectCfg.wikiDir) {
      const { storageRoot, wikiDir } = resolveCustomWikiPair(canonicalRepoRoot, projectCfg.wikiDir)
      const resolvedStorageRoot = projectCfg.storageRoot
        ? path.resolve(canonicalRepoRoot, expandHomePath(projectCfg.storageRoot))
        : storageRoot
      return {
        repoRoot,
        canonicalRepoRoot,
        storageRoot: resolvedStorageRoot,
        wikiDir,
        mode: 'custom',
        source: 'project-config',
        slug,
        vaultDir,
        registryPath,
      }
    }
    if (projectCfg.storageRoot) {
      const expandedRoot = expandHomePath(projectCfg.storageRoot)
      const storageRoot = path.isAbsolute(expandedRoot)
        ? path.resolve(expandedRoot)
        : path.resolve(canonicalRepoRoot, expandedRoot)
      return {
        repoRoot,
        canonicalRepoRoot,
        storageRoot,
        wikiDir: path.join(storageRoot, 'wiki'),
        mode: 'custom',
        source: 'project-config',
        slug,
        vaultDir,
        registryPath,
      }
    }
    if (projectCfg.storageMode === 'centralized') {
      const storageRoot = path.join(vaultDir, 'repos', slug)
      return {
        repoRoot,
        canonicalRepoRoot,
        storageRoot,
        wikiDir: path.join(storageRoot, 'wiki'),
        mode: 'centralized',
        source: 'project-config',
        slug,
        vaultDir,
        registryPath,
      }
    }
    if (projectCfg.storageMode === 'local') {
      return {
        repoRoot,
        canonicalRepoRoot,
        storageRoot: repoRoot,
        wikiDir: path.join(repoRoot, 'wiki'),
        mode: 'local',
        source: 'project-config',
        slug,
        vaultDir,
        registryPath,
      }
    }
  }

  // 4. 全局配置中的单仓库路径覆盖（优先匹配当前目录，未命中时回溯主仓路径）
  const targetKey = normalizeRepoKey(repoRoot)
  const canonicalKey = normalizeRepoKey(canonicalRepoRoot)
  let matchedOverride: string | undefined
  for (const [configuredRepo, configuredWiki] of Object.entries(globalCfg.repoOverrides)) {
    const normConfigured = normalizeRepoKey(configuredRepo)
    if (normConfigured === targetKey) {
      matchedOverride = configuredWiki
      break
    }
    if (normConfigured === canonicalKey && !matchedOverride) {
      matchedOverride = configuredWiki
    }
  }
  if (matchedOverride) {
    const { storageRoot, wikiDir } = resolveCustomWikiPair(canonicalRepoRoot, matchedOverride)
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot,
      wikiDir,
      mode: 'custom',
      source: 'global-override',
      slug,
      vaultDir,
      registryPath,
    }
  }

  // 5. 全局集中外置模式
  if (globalCfg.storageMode === 'centralized') {
    const storageRoot = path.join(vaultDir, 'repos', slug)
    return {
      repoRoot,
      canonicalRepoRoot,
      storageRoot,
      wikiDir: path.join(storageRoot, 'wiki'),
      mode: 'centralized',
      source: 'global-centralized',
      slug,
      vaultDir,
      registryPath,
    }
  }

  // 6. 默认回退：原位本地模式
  return {
    repoRoot,
    canonicalRepoRoot,
    storageRoot: repoRoot,
    wikiDir: path.join(repoRoot, 'wiki'),
    mode: 'local',
    source: 'default-local',
    slug,
    vaultDir,
    registryPath,
  }
}
