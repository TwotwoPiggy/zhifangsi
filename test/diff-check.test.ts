import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { analyzeDiffDrift, formatDiffDriftReport } from '../src/git/diff-analyzer.js'

describe('Git-Diff Incremental Drift & Invariant Analyzer (diff-check)', () => {
  let root: string

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'zhifangsi-diff-check-'))
    fs.mkdirSync(path.join(root, 'src', 'auth'), { recursive: true })
    fs.mkdirSync(path.join(root, 'wiki', 'modules'), { recursive: true })
    fs.writeFileSync(
      path.join(root, 'src', 'auth', 'token.ts'),
      `export function verifyToken(t: string): boolean { return Boolean(t); }\nexport function revokeSession(id: string): void {}\n`,
      'utf-8'
    )
    fs.writeFileSync(
      path.join(root, 'wiki', 'modules', 'auth.md'),
      `---\nid: auth\npath: src/auth\n---\n# Auth Module\n- \`verifyToken\`\n`,
      'utf-8'
    )
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  it('detects Wiki Drift when changed files introduce undocumented exports', () => {
    const report = analyzeDiffDrift(root, { changedFiles: ['src/auth/token.ts'] })
    expect(report.hasDrift).toBe(true)
    expect(report.needsAttention).toBe(true)
    expect(report.dirtyModules).toContain('auth')
    expect(report.driftItems.length).toBe(1)
    expect(report.driftItems[0].undocumentedExports).toEqual(['revokeSession'])
    expect(formatDiffDriftReport(report)).toContain('revokeSession')
  })

  it('returns clean (needsAttention=false) when all exports are documented or only non-code files changed', () => {
    fs.appendFileSync(path.join(root, 'wiki', 'modules', 'auth.md'), '\n- `revokeSession`\n', 'utf-8')
    const clean = analyzeDiffDrift(root, { changedFiles: ['src/auth/token.ts'] })
    expect(clean.hasDrift).toBe(false)
    expect(clean.needsAttention).toBe(false)

    const nonCode = analyzeDiffDrift(root, { changedFiles: ['README.md'] })
    expect(nonCode.changedCodeFiles).toEqual([])
    expect(nonCode.needsAttention).toBe(false)
  })
})
