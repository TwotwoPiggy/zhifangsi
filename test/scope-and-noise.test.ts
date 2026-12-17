import { describe, it, expect, afterEach } from 'vitest'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import {
  buildWorkspaceGraph,
  formatZhifangsiMap,
  searchLocalWorkspace,
  isNonProdNoisePath,
  matchesScopePath,
  normalizeScopePrefix,
} from '../src/mcp/helpers.js'

const tmpDirs: string[] = []

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zhifangsi-scope-'))
  tmpDirs.push(dir)
  return dir
}

function writeFile(root: string, rel: string, content: string) {
  const full = path.join(root, rel)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, content, 'utf-8')
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('zhifangsi scope filtering & non-prod noise downweighting', () => {
  it('detects non-production noise paths and normalizes scope prefixes', () => {
    expect(isNonProdNoisePath('frontend/packages/react/test/helpers/module-dom.mjs')).toBe(true)
    expect(isNonProdNoisePath('benchmark/locomo/run.py')).toBe(true)
    expect(isNonProdNoisePath('examples/basic-usage/demo.ts')).toBe(true)
    expect(isNonProdNoisePath('src/core/engine.test.ts')).toBe(true)
    expect(isNonProdNoisePath('src/core/engine.ts')).toBe(false)

    expect(normalizeScopePrefix('./src/core/')).toBe('src/core')
    expect(matchesScopePath('src/core/engine.ts', 'src/core')).toBe(true)
    expect(matchesScopePath('src/other/foo.ts', 'src/core')).toBe(false)
  })

  it('downweights test helpers in Top Hubs by default and restores them with includeTests', () => {
    const repo = makeTempRepo()
    writeFile(repo, 'src/core/base.ts', 'export function coreBase() { return 1 }\n')
    writeFile(repo, 'src/core/service.ts', "import { coreBase } from './base'\nexport function runService() { return coreBase() }\n")
    writeFile(repo, 'test/helpers/dom.ts', 'export function setupDom() {}\n')
    for (let i = 1; i <= 6; i++) {
      writeFile(repo, `test/case${i}.test.ts`, "import { setupDom } from './helpers/dom'\nsetupDom()\n")
    }

    const graph = buildWorkspaceGraph(repo)
    const defaultMap = formatZhifangsiMap(repo, graph, false)
    expect(defaultMap).toContain('src/core/base.ts')
    expect(defaultMap).not.toContain('**`test/helpers/dom.ts`**')
    expect(defaultMap).toContain('已自动降权')

    const withTestsMap = formatZhifangsiMap(repo, graph, false, { includeTests: true })
    expect(withTestsMap).toContain('**`test/helpers/dom.ts`**')
  })

  it('scopes graph building and local search with L0 abstract priority', () => {
    const repo = makeTempRepo()
    writeFile(repo, 'pkgA/auth.ts', 'export function verifyToken() { return true }\n')
    writeFile(repo, 'pkgB/billing.ts', 'export function verifyToken() { return false }\n')
    writeFile(repo, 'test/auth.test.ts', 'export function verifyToken() { return true }\n')
    writeFile(
      repo,
      'wiki/modules/pkgA.md',
      '---\ntitle: Auth Module\npath: pkgA\nabstract: 统一身份认证与 Token 校验模块\n---\n\n详细说明文档。\n'
    )

    const scopedGraph = buildWorkspaceGraph(repo, { scope: 'pkgA' })
    expect(scopedGraph.getAllFiles().map((f) => f.filePath)).toEqual(['pkgA/auth.ts'])

    const scopedMap = formatZhifangsiMap(repo, scopedGraph, false, { scope: 'pkgA' })
    expect(scopedMap).toContain('作用域: `pkgA`')

    const fullGraph = buildWorkspaceGraph(repo)
    const scopedHits = searchLocalWorkspace(repo, 'verifyToken', fullGraph, { scope: 'pkgA' })
    expect(scopedHits.some((h) => h.path === 'pkgA/auth.ts')).toBe(true)
    expect(scopedHits.some((h) => h.path === 'pkgB/billing.ts')).toBe(false)

    const wikiHits = searchLocalWorkspace(repo, 'Token 校验', fullGraph, { scope: 'pkgA' })
    expect(wikiHits[0]?.kind).toBe('wiki')
    expect(wikiHits[0]?.snippet).toContain('统一身份认证与 Token 校验模块')

    const fullHits = searchLocalWorkspace(repo, 'verifyToken', fullGraph)
    const prodHit = fullHits.find((h) => h.path === 'pkgA/auth.ts')
    const testHit = fullHits.find((h) => h.path === 'test/auth.test.ts')
    expect(prodHit && testHit && prodHit.score > testHit.score).toBe(true)
  })
})
