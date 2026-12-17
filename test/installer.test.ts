import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { runInstaller } from '../scripts/install-antigravity.mjs'

describe('Cross-Harness Installer (--superagent & --dsh)', () => {
  let tmpHome: string
  let tmpCwd: string

  beforeEach(() => {
    tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'zhifangsi-install-home-'))
    tmpCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'zhifangsi-install-cwd-'))
  })

  afterEach(() => {
    fs.rmSync(tmpHome, { recursive: true, force: true })
    fs.rmSync(tmpCwd, { recursive: true, force: true })
  })

  it('installs and uninstalls --superagent with single skill, gateway mcp.json, and static schema cache', () => {
    // 预置旧版子技能，验证安装时自动清理（8→1）
    const legacySubDir = path.join(tmpHome, '.superagent', 'skills', 'zhifangsi-map')
    fs.mkdirSync(legacySubDir, { recursive: true })
    fs.writeFileSync(path.join(legacySubDir, 'SKILL.md'), 'legacy', 'utf-8')

    const res = runInstaller(['--superagent', '--role', 'router'], {
      homeDir: tmpHome,
      cwd: tmpCwd,
      skipBuild: true,
    })

    expect(res.uninstalled).toBe(false)
    expect(res.installedRuntimes).toContain('superagent')

    const mcpPath = path.join(tmpHome, '.superagent', 'mcp.json')
    expect(fs.existsSync(mcpPath)).toBe(true)
    const mcpCfg = JSON.parse(fs.readFileSync(mcpPath, 'utf-8'))
    expect(mcpCfg.mcpServers.zhifangsi.args).toEqual(expect.arrayContaining(['--role', 'gateway']))
    expect(mcpCfg.mcpServers.zhifangsi.trust).toBe('readonly')

    const schemaPath = path.join(tmpHome, '.superagent', 'mcp-schemas', 'zhifangsi', 'zhifangsi_map.json')
    expect(fs.existsSync(schemaPath)).toBe(true)
    expect(fs.existsSync(path.join(tmpHome, '.superagent', 'skills', 'zhifangsi', 'SKILL.md'))).toBe(true)
    expect(fs.existsSync(legacySubDir)).toBe(false)

    // Uninstall cleanly removes SuperAgent entries
    const unRes = runInstaller(['--uninstall', '--superagent'], {
      homeDir: tmpHome,
      cwd: tmpCwd,
      skipBuild: true,
    })
    expect(unRes.uninstalled).toBe(true)
    const afterMcp = JSON.parse(fs.readFileSync(mcpPath, 'utf-8'))
    expect(afterMcp.mcpServers.zhifangsi).toBeUndefined()
    expect(fs.existsSync(path.join(tmpHome, '.superagent', 'mcp-schemas', 'zhifangsi'))).toBe(false)
    expect(fs.existsSync(path.join(tmpHome, '.superagent', 'skills', 'zhifangsi'))).toBe(false)
  })

  it('installs and uninstalls --dsh globally', () => {
    const res = runInstaller(['--dsh'], {
      homeDir: tmpHome,
      cwd: tmpCwd,
      skipBuild: true,
    })
    expect(res.installedRuntimes).toContain('dsh')
    const dshMcp = path.join(tmpHome, '.dsh', 'mcp_config.json')
    expect(fs.existsSync(dshMcp)).toBe(true)
    expect(fs.existsSync(path.join(tmpHome, '.dsh', 'skills', 'zhifangsi', 'SKILL.md'))).toBe(true)

    runInstaller(['--uninstall', '--dsh'], {
      homeDir: tmpHome,
      cwd: tmpCwd,
      skipBuild: true,
    })
    const afterMcp = JSON.parse(fs.readFileSync(dshMcp, 'utf-8'))
    expect(afterMcp.mcpServers.zhifangsi).toBeUndefined()
  })

  it('writes a token-lean gateway role for --copilot by default with --lean', () => {
    const res = runInstaller(['--copilot', '--lean'], {
      homeDir: tmpHome,
      cwd: tmpCwd,
      skipBuild: true,
    })
    expect(res.installedRuntimes).toContain('copilot')

    const cfg = JSON.parse(fs.readFileSync(path.join(tmpHome, '.copilot', 'mcp-config.json'), 'utf-8'))
    expect(cfg.mcpServers.zhifangsi.args).toEqual(expect.arrayContaining(['--role', 'gateway']))

    // 收敛后的 instructions 必须显著短于旧版（旧版 ~1408 字符）
    const instructions = fs.readFileSync(
      path.join(tmpHome, '.copilot', 'instructions', 'zhifangsi.instructions.md'),
      'utf-8'
    )
    expect(instructions.length).toBeLessThan(800)
  })
})
