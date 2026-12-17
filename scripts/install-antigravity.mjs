#!/usr/bin/env node

// 职方司 (zhifangsi) - 声明式跨宿主安装与配置集成器 (支持 NPM 全局 / npx / 本地源码)
// 统一管理全局宿主 (Antigravity / Copilot / SuperAgent / DSH) 与工作区宿主 (VS Code / Qoder / Claude / Cursor)。

import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'
import { ZHIFANGSI_TOOL_DEFINITIONS } from '../dist/mcp/tools.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..')

/** 历史版本拆分过的 7 个子技能，升级/重装时自动清理，收敛为单一 zhifangsi Skill */
const LEGACY_SUB_SKILLS = [
  'zhifangsi-check',
  'zhifangsi-init',
  'zhifangsi-map',
  'zhifangsi-skeleton',
  'zhifangsi-sync',
  'zhifangsi-trace',
  'zhifangsi-update',
]

function getPackageVersion(root = projectRoot) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8'))
    return pkg.version || '1.2.0'
  } catch {
    return '1.2.0'
  }
}

function normalizePathKey(p) {
  const resolved = path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '')
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

export function resolveHomeDir(customHomeDir) {
  if (customHomeDir) return path.resolve(customHomeDir)
  if (process.env.ZHIFANGSI_HOME_DIR) return path.resolve(process.env.ZHIFANGSI_HOME_DIR)
  return process.env.USERPROFILE || process.env.HOME || os.homedir() || ''
}

export function resolveCopilotHome(customHomeDir, customCopilotHome) {
  if (customCopilotHome) return path.resolve(customCopilotHome)
  if (process.env.ZHIFANGSI_COPILOT_HOME) return path.resolve(process.env.ZHIFANGSI_COPILOT_HOME)
  const isSandboxedHome = Boolean(customHomeDir || process.env.ZHIFANGSI_HOME_DIR)
  if (!isSandboxedHome && process.env.COPILOT_HOME) {
    return path.resolve(process.env.COPILOT_HOME)
  }
  return path.join(resolveHomeDir(customHomeDir), '.copilot')
}

export function resolveVscodeUserDir(customHomeDir, customVscodeUserDir) {
  if (customVscodeUserDir) return path.resolve(customVscodeUserDir)
  if (process.env.ZHIFANGSI_VSCODE_USER_DIR) return path.resolve(process.env.ZHIFANGSI_VSCODE_USER_DIR)
  const isSandboxedHome = Boolean(customHomeDir || process.env.ZHIFANGSI_HOME_DIR)
  const homeDir = resolveHomeDir(customHomeDir)
  if (process.platform === 'win32') {
    if (!isSandboxedHome && process.env.APPDATA) return path.join(process.env.APPDATA, 'Code', 'User')
    return path.join(homeDir, 'AppData', 'Roaming', 'Code', 'User')
  }
  if (process.platform === 'darwin') {
    return path.join(homeDir, 'Library', 'Application Support', 'Code', 'User')
  }
  return path.join(homeDir, '.config', 'Code', 'User')
}

export function getInstallManifestPath(customHomeDir) {
  if (process.env.ZHIFANGSI_INSTALL_MANIFEST) return path.resolve(process.env.ZHIFANGSI_INSTALL_MANIFEST)
  return path.join(resolveHomeDir(customHomeDir), '.zhifangsi', 'install-manifest.json')
}

export function getAntigravityManifestPath(customHomeDir) {
  return path.join(resolveHomeDir(customHomeDir), '.gemini', 'antigravity', 'zhifangsi', 'install-manifest.json')
}

export function loadInstallManifest(customHomeDir) {
  const manifestPath = getInstallManifestPath(customHomeDir)
  const fallback = {
    version: getPackageVersion(),
    updatedAt: '',
    source: projectRoot,
    runtimes: {},
    workspaces: [],
  }
  if (!fs.existsSync(manifestPath)) return fallback
  try {
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
    return {
      version: parsed.version || fallback.version,
      updatedAt: parsed.updatedAt || '',
      source: parsed.source || projectRoot,
      runtimes: parsed.runtimes && typeof parsed.runtimes === 'object' ? parsed.runtimes : {},
      workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : [],
    }
  } catch {
    return fallback
  }
}

function saveInstallManifest(manifest, customHomeDir) {
  const manifestPath = getInstallManifestPath(customHomeDir)
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true })
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf-8')
  return manifestPath
}

function upsertWorkspaceRecord(manifest, record) {
  const key = `${record.runtime}:${normalizePathKey(record.cwd)}`
  const idx = manifest.workspaces.findIndex((w) => `${w.runtime}:${normalizePathKey(w.cwd)}` === key)
  if (idx >= 0) manifest.workspaces[idx] = record
  else manifest.workspaces.push(record)
}

function removeWorkspaceRecord(manifest, runtime, cwd) {
  const key = `${runtime}:${normalizePathKey(cwd)}`
  manifest.workspaces = manifest.workspaces.filter((w) => `${w.runtime}:${normalizePathKey(w.cwd)}` !== key)
}

/** 兼容 VS Code JSONC（含行注释、块注释、尾随逗号）的安全 JSON 对象解析 */
export function parseJsoncObject(raw, fallback = {}) {
  if (!raw || typeof raw !== 'string') return { ...fallback }
  const trimmed = raw.trim()
  if (!trimmed) return { ...fallback }
  try {
    const direct = JSON.parse(trimmed)
    return direct && typeof direct === 'object' && !Array.isArray(direct) ? direct : { ...fallback }
  } catch {
    // 剥离 JSONC 注释与尾随逗号
  }

  let out = ''
  let inString = false
  let escaped = false
  let inLineComment = false
  let inBlockComment = false

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]
    const next = trimmed[i + 1]
    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false
        out += ch
      }
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false
        i++
      }
      continue
    }
    if (inString) {
      out += ch
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      out += ch
    } else if (ch === '/' && next === '/') {
      inLineComment = true
      i++
    } else if (ch === '/' && next === '*') {
      inBlockComment = true
      i++
    } else {
      out += ch
    }
  }

  try {
    const parsed = JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : { ...fallback }
  } catch {
    return { ...fallback }
  }
}

function upsertServerInJsonFile(filePath, rootKey, serverName, serverEntry) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  let cfg = { [rootKey]: {} }
  if (fs.existsSync(filePath)) {
    try {
      cfg = parseJsoncObject(fs.readFileSync(filePath, 'utf-8'), { [rootKey]: {} })
    } catch {
      cfg = { [rootKey]: {} }
    }
  }
  if (!cfg[rootKey] || typeof cfg[rootKey] !== 'object' || Array.isArray(cfg[rootKey])) {
    cfg[rootKey] = {}
  }
  cfg[rootKey][serverName] = serverEntry
  fs.writeFileSync(filePath, JSON.stringify(cfg, null, 2) + '\n', 'utf-8')
}

function removeServerFromJsonFile(filePath, rootKey, serverName) {
  if (!fs.existsSync(filePath)) return false
  try {
    const cfg = parseJsoncObject(fs.readFileSync(filePath, 'utf-8'), {})
    if (cfg[rootKey] && cfg[rootKey][serverName]) {
      delete cfg[rootKey][serverName]
      fs.writeFileSync(filePath, JSON.stringify(cfg, null, 2) + '\n', 'utf-8')
      return true
    }
  } catch {
    // ignore invalid json
  }
  return false
}

/** 同步单一主技能 zhifangsi/SKILL.md，并自动清理历史残留的 7 个旧子技能目录 */
function syncSkillsDirectory(pkgRoot, targetSkillsBaseDir) {
  const installedSkills = []
  const mainSkillDir = path.join(targetSkillsBaseDir, 'zhifangsi')
  const sourceMainSkill = path.join(pkgRoot, 'SKILL.md')

  if (fs.existsSync(sourceMainSkill)) {
    if (fs.existsSync(mainSkillDir) && fs.lstatSync(mainSkillDir).isSymbolicLink()) {
      console.log(`   \x1b[33m⚠ 已跳过符号链接技能目录:\x1b[0m ${mainSkillDir}`)
    } else {
      fs.mkdirSync(mainSkillDir, { recursive: true })
      const targetMainSkill = path.join(mainSkillDir, 'SKILL.md')
      fs.copyFileSync(sourceMainSkill, targetMainSkill)
      installedSkills.push('zhifangsi')
      console.log(`   \x1b[32m✔ [主技能]\x1b[0m ${targetMainSkill} (/zhifangsi)`)
    }
  }

  for (const legacyName of LEGACY_SUB_SKILLS) {
    const legacyDir = path.join(targetSkillsBaseDir, legacyName)
    if (fs.existsSync(legacyDir) && !fs.lstatSync(legacyDir).isSymbolicLink()) {
      fs.rmSync(legacyDir, { recursive: true, force: true })
      console.log(`   \x1b[33m🧹 已清理旧子技能:\x1b[0m ${legacyDir}`)
    }
  }

  return installedSkills
}

function removeSkillsDirectory(targetSkillsBaseDir, recordedSkills = []) {
  const skillSet = new Set(['zhifangsi', ...LEGACY_SUB_SKILLS, ...(Array.isArray(recordedSkills) ? recordedSkills : [])])
  const removed = []
  for (const sName of skillSet) {
    const targetDir = path.join(targetSkillsBaseDir, sName)
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true })
      removed.push(targetDir)
      console.log(`   \x1b[32m✔ 已移除技能:\x1b[0m ${targetDir}`)
    }
  }
  return removed
}

function writeToolSchemaCache(schemaDir, instructionsText) {
  fs.mkdirSync(schemaDir, { recursive: true })
  // 清理已移除的旧工具 schema（如 zhifangsi_bootstrap / zhifangsi_bridge_status / zhifangsi_workflow_trace）
  const activeFiles = new Set(ZHIFANGSI_TOOL_DEFINITIONS.map((t) => `${t.name}.json`))
  for (const existing of fs.readdirSync(schemaDir)) {
    if (existing.endsWith('.json') && !activeFiles.has(existing)) {
      fs.unlinkSync(path.join(schemaDir, existing))
    }
  }
  for (const tool of ZHIFANGSI_TOOL_DEFINITIONS) {
    const schemaPayload = {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    }
    fs.writeFileSync(path.join(schemaDir, `${tool.name}.json`), JSON.stringify(schemaPayload, null, 2), 'utf-8')
  }
  fs.writeFileSync(path.join(schemaDir, 'instructions.md'), instructionsText, 'utf-8')
}

const INSTRUCTIONS_CONTENT = `# 兵部职方司 (Zhifangsi) MCP 工具指南

默认以 \`gateway\` 模式运行（仅常驻 3 个元工具，省 Token），按需通过 \`zhifangsi_invoke\` 派发以下 8 个底层工具（完整契约见 \`zhifangsi_capabilities\`）：
- \`zhifangsi_map\`：全库舆图、Top Hubs、循环依赖与桥接状态（\`include_bridge: true\`）
- \`zhifangsi_module_info\`：单模块契约或业务流时序（传 \`module_name\` 或 \`workflow_name\`）
- \`zhifangsi_search\`：LLM Wiki LanceDB / 本地 Wiki + AST 符号混合检索
- \`zhifangsi_skeleton\`：目标文件/模块 + N 跳邻居高密骨架（节省 85%+ Token）
- \`zhifangsi_impact\`：拟改文件爆炸半径、波及模块与高危关隘预警
- \`zhifangsi_check_invariants\`：关防守则、循环依赖与 Wiki 漂移巡检
- \`zhifangsi_init\`：一键初始化与冷启动 AST 建档（\`bootstrap_only: true\` 仅建档）
- \`zhifangsi_repos\`：L1 跨项目路由名片寻址
`

export const COPILOT_INSTRUCTIONS_CONTENT = `---
name: zhifangsi
description: 职方司代码库舆图与架构守则工具索引
applyTo: '**'
---

# 职方司 (zhifangsi) 工具索引

分析大型代码库、重构或改核心文件前，用职方司工具替代盲扫，可显著降 Token：
- 全景/模块/检索：\`zhifangsi_map\`、\`zhifangsi_module_info\`（支持 \`workflow_name\`）、\`zhifangsi_search\`
- 低 Token 读代码：\`zhifangsi_skeleton\`（传 \`target\`，节省 85%+）
- 改前评估与巡检：\`zhifangsi_impact\`、\`zhifangsi_check_invariants\`
- 初始化与跨项目：\`zhifangsi_init\`（支持 \`bootstrap_only\`）、\`zhifangsi_repos\`

默认 \`gateway\` 模式通过 \`zhifangsi_invoke\` / \`zhifangsi_chain\` 派发，清单见 \`zhifangsi_capabilities\`；单一斜杠技能 \`/zhifangsi\`。
`

function parseInstallFlags(rawArgs) {
  let explicitRole = undefined
  for (let i = 0; i < rawArgs.length; i++) {
    if (rawArgs[i] === '--role' && rawArgs[i + 1]) {
      explicitRole = rawArgs[i + 1].trim().toLowerCase()
    } else if (rawArgs[i].startsWith('--role=')) {
      explicitRole = rawArgs[i].slice('--role='.length).trim().toLowerCase()
    }
  }
  const normalizedRole = explicitRole === 'all' ? 'all' : explicitRole ? 'gateway' : undefined
  const hasAll = rawArgs.includes('--all')
  const flags = {
    isUninstall: rawArgs.includes('--uninstall') || rawArgs.includes('-u'),
    hasGlobal: rawArgs.includes('--global') || rawArgs.includes('-g'),
    hasLocal: rawArgs.includes('--local') || rawArgs.includes('-l'),
    hasAll,
    antigravity: rawArgs.includes('--antigravity'),
    copilot: rawArgs.includes('--copilot') || rawArgs.includes('--vscode-copilot'),
    vscode: rawArgs.includes('--vscode'),
    vscodeProfile: rawArgs.includes('--vscode-profile') || rawArgs.includes('--legacy-mcp'),
    qoder: rawArgs.includes('--qoder'),
    claude: rawArgs.includes('--claude'),
    cursor: rawArgs.includes('--cursor'),
    superagent: rawArgs.includes('--superagent'),
    dsh: rawArgs.includes('--dsh'),
    role: normalizedRole || 'gateway',
  }

  const hasExplicitTarget =
    hasAll ||
    flags.antigravity ||
    flags.copilot ||
    flags.vscode ||
    flags.qoder ||
    flags.claude ||
    flags.cursor ||
    flags.superagent ||
    flags.dsh

  return {
    ...flags,
    hasExplicitTarget,
    want: {
      antigravity: hasAll || flags.antigravity || !hasExplicitTarget,
      copilot: hasAll || (flags.copilot && (!flags.hasLocal || flags.hasGlobal)) || (flags.vscode && flags.hasGlobal),
      superagent: hasAll || flags.superagent,
      dsh: hasAll || flags.dsh,
      vscodeWs: hasAll || (flags.vscode && (!flags.hasGlobal || flags.hasLocal)) || (flags.copilot && flags.hasLocal),
      qoderWs: hasAll || flags.qoder || flags.claude,
      qoderRuntime: flags.claude && !flags.qoder ? 'claude' : 'qoder',
      cursorWs: hasAll || flags.cursor,
    },
  }
}

function buildGlobalHostSpecs({ homeDir, copilotHome, vscodeUserDir, nodePath, mcpServerScript, role, vscodeProfile, manifest }) {
  const mcpArgs = role === 'all' ? [mcpServerScript, '--role', 'all'] : [mcpServerScript, '--role', 'gateway']
  const geminiRoot = path.join(homeDir, '.gemini')
  const legacyProfileEnabled = vscodeProfile || Boolean(manifest.runtimes?.copilot?.legacyProfileEnabled)

  return {
    antigravity: {
      label: 'Antigravity (全局)',
      skillsDir: path.join(geminiRoot, 'antigravity', 'skills'),
      mcpFiles: [
        { path: path.join(geminiRoot, 'config', 'mcp_config.json'), rootKey: 'mcpServers', entry: { command: nodePath, args: mcpArgs } },
        { path: path.join(geminiRoot, 'antigravity', 'mcp_config.json'), rootKey: 'mcpServers', entry: { command: nodePath, args: mcpArgs } },
      ],
      schemaDir: path.join(geminiRoot, 'antigravity', 'mcp', 'zhifangsi'),
      extraManifestPath: getAntigravityManifestPath(homeDir),
      meta: { role },
    },
    copilot: {
      label: 'VS Code Copilot (全局)',
      skillsDir: path.join(copilotHome, 'skills'),
      instructionsFile: path.join(copilotHome, 'instructions', 'zhifangsi.instructions.md'),
      instructionsContent: COPILOT_INSTRUCTIONS_CONTENT,
      mcpFiles: [
        {
          path: path.join(copilotHome, 'mcp-config.json'),
          rootKey: 'mcpServers',
          entry: { type: 'local', command: nodePath, args: mcpArgs, tools: ['*'] },
        },
        ...(legacyProfileEnabled
          ? [{ path: path.join(vscodeUserDir, 'mcp.json'), rootKey: 'servers', entry: { type: 'stdio', command: nodePath, args: mcpArgs } }]
          : []),
      ],
      extraInstructionsFile: legacyProfileEnabled ? path.join(vscodeUserDir, 'prompts', 'zhifangsi.instructions.md') : undefined,
      meta: {
        copilotHome,
        skillsDir: path.join(copilotHome, 'skills'),
        instructionsFile: path.join(copilotHome, 'instructions', 'zhifangsi.instructions.md'),
        mcpConfigFile: path.join(copilotHome, 'mcp-config.json'),
        legacyProfileEnabled,
        ...(legacyProfileEnabled
          ? {
              vscodeUserDir,
              vscodeUserMcpFile: path.join(vscodeUserDir, 'mcp.json'),
              vscodeUserInstructionsFile: path.join(vscodeUserDir, 'prompts', 'zhifangsi.instructions.md'),
            }
          : {}),
        role,
      },
    },
    superagent: {
      label: 'Universal SuperAgent (全局)',
      skillsDir: path.join(homeDir, '.superagent', 'skills'),
      mcpFiles: [
        {
          path: path.join(homeDir, '.superagent', 'mcp.json'),
          rootKey: 'mcpServers',
          entry: { command: nodePath, args: mcpArgs, trust: role === 'all' ? 'default' : 'readonly' },
        },
      ],
      schemaDir: path.join(homeDir, '.superagent', 'mcp-schemas', 'zhifangsi'),
      meta: {
        role,
        skillsDir: path.join(homeDir, '.superagent', 'skills'),
        mcpConfigFile: path.join(homeDir, '.superagent', 'mcp.json'),
        schemaDir: path.join(homeDir, '.superagent', 'mcp-schemas', 'zhifangsi'),
      },
    },
    dsh: {
      label: 'DeepSeek Harness / DSH (全局)',
      skillsDir: path.join(homeDir, '.dsh', 'skills'),
      mcpFiles: [
        { path: path.join(homeDir, '.dsh', 'mcp_config.json'), rootKey: 'mcpServers', entry: { command: nodePath, args: mcpArgs } },
      ],
      meta: {
        role,
        skillsDir: path.join(homeDir, '.dsh', 'skills'),
        mcpConfigFile: path.join(homeDir, '.dsh', 'mcp_config.json'),
      },
    },
  }
}

export function runInstaller(rawArgs = [], options = {}) {
  const pkgRoot = options.projectRoot ? path.resolve(options.projectRoot) : projectRoot
  const version = getPackageVersion(pkgRoot)
  const homeDir = resolveHomeDir(options.homeDir)
  if (!homeDir) {
    console.error('\x1b[31m[错误]\x1b[0m 无法获取当前用户主目录 (USERPROFILE/HOME)。')
    process.exit(1)
  }

  const cwd = options.cwd ? path.resolve(options.cwd) : process.cwd()
  const copilotHome = resolveCopilotHome(options.homeDir, options.copilotHome)
  const vscodeUserDir = resolveVscodeUserDir(options.homeDir, options.vscodeUserDir)
  const parsed = parseInstallFlags(rawArgs)
  const mcpServerScript = path.join(pkgRoot, 'dist', 'mcp', 'server.js')
  const nodePath = process.execPath
  const manifest = loadInstallManifest(homeDir)
  const nowIso = new Date().toISOString()
  const toolNames = ZHIFANGSI_TOOL_DEFINITIONS.map((t) => t.name)

  const globalSpecs = buildGlobalHostSpecs({
    homeDir,
    copilotHome,
    vscodeUserDir,
    nodePath,
    mcpServerScript,
    role: parsed.role,
    vscodeProfile: parsed.vscodeProfile,
    manifest,
  })

  if (parsed.isUninstall) {
    console.log(`\x1b[36m[职方司]\x1b[0m 正在卸载职方司 (zhifangsi v${version}) 集成配置...\n`)

    const globalUninstallTargets = {
      antigravity: parsed.want.antigravity,
      copilot:
        parsed.want.copilot ||
        (!parsed.hasExplicitTarget &&
          (Boolean(manifest.runtimes?.copilot) ||
            fs.existsSync(path.join(copilotHome, 'skills', 'zhifangsi')) ||
            fs.existsSync(path.join(copilotHome, 'instructions', 'zhifangsi.instructions.md')))),
      superagent: parsed.want.superagent || (!parsed.hasExplicitTarget && Boolean(manifest.runtimes?.superagent)),
      dsh: parsed.want.dsh || (!parsed.hasExplicitTarget && Boolean(manifest.runtimes?.dsh)),
    }

    for (const [key, shouldRemove] of Object.entries(globalUninstallTargets)) {
      if (!shouldRemove) continue
      const spec = globalSpecs[key]
      const prev = manifest.runtimes?.[key]
      const skillsDir = prev?.skillsDir || spec.skillsDir
      if (skillsDir) removeSkillsDirectory(skillsDir, prev?.skills)

      for (const f of spec.mcpFiles) {
        if (removeServerFromJsonFile(f.path, f.rootKey, 'zhifangsi')) {
          console.log(`   \x1b[32m✔ [${spec.label}]\x1b[0m 已清理 MCP 配置: ${f.path}`)
        }
      }
      for (const file of [prev?.instructionsFile || spec.instructionsFile, spec.extraInstructionsFile]) {
        if (file && fs.existsSync(file)) {
          fs.unlinkSync(file)
          console.log(`   \x1b[32m✔ [${spec.label}]\x1b[0m 已移除指令: ${file}`)
        }
      }
      if (spec.schemaDir && fs.existsSync(spec.schemaDir)) {
        fs.rmSync(spec.schemaDir, { recursive: true, force: true })
        console.log(`   \x1b[32m✔ [${spec.label}]\x1b[0m 已移除 Schema 缓存: ${spec.schemaDir}`)
      }
      if (spec.extraManifestPath && fs.existsSync(spec.extraManifestPath)) {
        fs.rmSync(path.dirname(spec.extraManifestPath), { recursive: true, force: true })
      }
      delete manifest.runtimes[key]
    }

    if (parsed.want.vscodeWs) {
      const wsMcp = path.join(cwd, '.vscode', 'mcp.json')
      const wsSkillsDir = path.join(cwd, '.github', 'skills')
      const wsInstr = path.join(cwd, '.github', 'instructions', 'zhifangsi.instructions.md')
      const wsRecord = manifest.workspaces.find((w) => w.runtime === 'vscode' && normalizePathKey(w.cwd) === normalizePathKey(cwd))
      if (removeServerFromJsonFile(wsMcp, 'servers', 'zhifangsi')) console.log(`   \x1b[32m✔ [VS Code]\x1b[0m 已清理 ${wsMcp}`)
      removeSkillsDirectory(wsSkillsDir, wsRecord?.skills)
      if (fs.existsSync(wsInstr)) fs.unlinkSync(wsInstr)
      removeWorkspaceRecord(manifest, 'vscode', cwd)
    }

    if (parsed.want.qoderWs) {
      const qoderMcp = path.join(cwd, '.mcp.json')
      if (removeServerFromJsonFile(qoderMcp, 'mcpServers', 'zhifangsi')) console.log(`   \x1b[32m✔ [Qoder / Claude]\x1b[0m 已清理 ${qoderMcp}`)
      removeWorkspaceRecord(manifest, 'qoder', cwd)
      removeWorkspaceRecord(manifest, 'claude', cwd)
    }

    if (parsed.want.cursorWs) {
      const cursorMcp = path.join(cwd, '.cursor', 'mcp.json')
      if (removeServerFromJsonFile(cursorMcp, 'mcpServers', 'zhifangsi')) console.log(`   \x1b[32m✔ [Cursor]\x1b[0m 已清理 ${cursorMcp}`)
      removeWorkspaceRecord(manifest, 'cursor', cwd)
    }

    const globalManifestPath = getInstallManifestPath(homeDir)
    if (Object.keys(manifest.runtimes).length === 0 && manifest.workspaces.length === 0) {
      if (fs.existsSync(globalManifestPath)) fs.unlinkSync(globalManifestPath)
    } else {
      manifest.version = version
      manifest.updatedAt = nowIso
      saveInstallManifest(manifest, homeDir)
    }

    console.log(`\n\x1b[32m✔ 职方司 (zhifangsi) 卸载完成。\x1b[0m`)
    return {
      version,
      uninstalled: true,
      installedRuntimes: Object.keys(manifest.runtimes),
      installedWorkspaces: manifest.workspaces,
      manifestPath: globalManifestPath,
    }
  }

  console.log(`\x1b[36m[职方司]\x1b[0m 开始安装与注册职方司引擎 (v${version} | role=${parsed.role})...\n`)

  if (!options.skipBuild && !fs.existsSync(mcpServerScript) && fs.existsSync(path.join(pkgRoot, 'tsconfig.json'))) {
    console.log('\x1b[33m[提示]\x1b[0m 正在编译 TypeScript 产物 (dist/)...')
    execSync('npm run build', { cwd: pkgRoot, stdio: 'inherit' })
  }

  const installedRuntimes = []
  const installedWorkspaces = []

  // 1. 声明式安装全局宿主
  for (const [key, spec] of Object.entries(globalSpecs)) {
    if (!parsed.want[key]) continue
    console.log(`\n[${spec.label}] 正在同步配置...`)
    const skills = spec.skillsDir ? syncSkillsDirectory(pkgRoot, spec.skillsDir) : []

    for (const f of spec.mcpFiles) {
      upsertServerInJsonFile(f.path, f.rootKey, 'zhifangsi', f.entry)
      console.log(`   \x1b[32m✔ [MCP]\x1b[0m ${f.path} (role=${parsed.role})`)
    }
    if (spec.instructionsFile && spec.instructionsContent) {
      fs.mkdirSync(path.dirname(spec.instructionsFile), { recursive: true })
      fs.writeFileSync(spec.instructionsFile, spec.instructionsContent, 'utf-8')
      console.log(`   \x1b[32m✔ [指令]\x1b[0m ${spec.instructionsFile}`)
    }
    if (spec.extraInstructionsFile && spec.instructionsContent) {
      fs.mkdirSync(path.dirname(spec.extraInstructionsFile), { recursive: true })
      fs.writeFileSync(spec.extraInstructionsFile, spec.instructionsContent, 'utf-8')
    }
    if (spec.schemaDir) {
      writeToolSchemaCache(spec.schemaDir, INSTRUCTIONS_CONTENT)
      console.log(`   \x1b[32m✔ [Schema 缓存]\x1b[0m ${spec.schemaDir} (${toolNames.length} 工具)`)
    }

    const record = {
      version,
      installed_at: nowIso,
      source: pkgRoot,
      runtime: key,
      scope: 'global',
      skills,
      mcp_tools: toolNames,
      ...spec.meta,
    }
    if (spec.extraManifestPath) {
      fs.mkdirSync(path.dirname(spec.extraManifestPath), { recursive: true })
      fs.writeFileSync(spec.extraManifestPath, JSON.stringify(record, null, 2) + '\n', 'utf-8')
    }
    manifest.runtimes[key] = record
    installedRuntimes.push(key)
  }

  // 2. 声明式安装工作区宿主
  const wsArgs = parsed.role === 'all' ? [mcpServerScript, '--role', 'all'] : [mcpServerScript, '--role', 'gateway']
  const workspaceSpecs = [
    {
      enabled: parsed.want.vscodeWs,
      runtime: 'vscode',
      configFile: path.join(cwd, '.vscode', 'mcp.json'),
      rootKey: 'servers',
      entry: { type: 'stdio', command: nodePath, args: wsArgs },
      withCopilotAssets: !parsed.want.copilot || parsed.hasLocal,
    },
    {
      enabled: parsed.want.qoderWs,
      runtime: parsed.want.qoderRuntime,
      configFile: path.join(cwd, '.mcp.json'),
      rootKey: 'mcpServers',
      entry: { command: nodePath, args: wsArgs },
    },
    {
      enabled: parsed.want.cursorWs,
      runtime: 'cursor',
      configFile: path.join(cwd, '.cursor', 'mcp.json'),
      rootKey: 'mcpServers',
      entry: { command: nodePath, args: wsArgs },
    },
  ]

  for (const ws of workspaceSpecs) {
    if (!ws.enabled) continue
    upsertServerInJsonFile(ws.configFile, ws.rootKey, 'zhifangsi', ws.entry)
    console.log(`   \x1b[32m✔ [${ws.runtime} 工作区 MCP]\x1b[0m ${ws.configFile} (role=${parsed.role})`)

    let extra = {}
    if (ws.withCopilotAssets) {
      const wsSkillsDir = path.join(cwd, '.github', 'skills')
      const wsInstr = path.join(cwd, '.github', 'instructions', 'zhifangsi.instructions.md')
      const wsSkills = syncSkillsDirectory(pkgRoot, wsSkillsDir)
      fs.mkdirSync(path.dirname(wsInstr), { recursive: true })
      fs.writeFileSync(wsInstr, COPILOT_INSTRUCTIONS_CONTENT, 'utf-8')
      extra = { skillsDir: wsSkillsDir, skills: wsSkills, instructionsFile: wsInstr }
    }

    const rec = { runtime: ws.runtime, cwd, configFile: ws.configFile, ...extra, version, installed_at: nowIso }
    upsertWorkspaceRecord(manifest, rec)
    installedWorkspaces.push(rec)
  }

  manifest.version = version
  manifest.updatedAt = nowIso
  manifest.source = pkgRoot
  const manifestPath = saveInstallManifest(manifest, homeDir)

  console.log(`\n\x1b[32m✔ 职方司 (zhifangsi v${version}) 安装与集成完成！\x1b[0m (清单: ${manifestPath})`)
  return { version, uninstalled: false, installedRuntimes, installedWorkspaces, manifestPath }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase()
if (isMain) {
  runInstaller(process.argv.slice(2))
}
