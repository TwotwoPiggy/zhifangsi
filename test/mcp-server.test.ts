import { describe, expect, it } from 'vitest'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { pathToFileURL } from 'url'
import {
  createZhifangsiMcpServer,
  fileUriToLocalPath,
  parseMcpRoleFromArgv,
  resolveDefaultTargetDir,
} from '../src/mcp/server'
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

describe('Zhifangsi MCP Server & Tools', () => {
  it('creates server with 8 core tools in all mode and 3 meta tools in default gateway mode', async () => {
    const gatewayServer = createZhifangsiMcpServer()
    expect(gatewayServer).toBeDefined()
    const gwList = (gatewayServer as any)._requestHandlers.get('tools/list')
    const gwTools = (await gwList({ method: 'tools/list', params: {} }, {})).tools
    expect(gwTools.map((t: any) => t.name).sort()).toEqual([
      'zhifangsi_capabilities',
      'zhifangsi_chain',
      'zhifangsi_invoke',
    ])

    const allServer = createZhifangsiMcpServer(new LLMWikiBridge(), { role: 'all' })
    const listHandler = (allServer as any)._requestHandlers.get('tools/list')
    const toolsResult = await listHandler({ method: 'tools/list', params: {} }, {})
    const toolNames = toolsResult.tools.map((t: any) => t.name)

    expect(toolNames).toHaveLength(8)
    expect(toolNames).toEqual(
      expect.arrayContaining([
        'zhifangsi_init',
        'zhifangsi_map',
        'zhifangsi_module_info',
        'zhifangsi_search',
        'zhifangsi_check_invariants',
        'zhifangsi_skeleton',
        'zhifangsi_impact',
        'zhifangsi_repos',
      ])
    )
  })

  it('buildWorkspaceGraph correctly processes repository AST', () => {
    const graph = buildWorkspaceGraph(process.cwd())
    const analysis = graph.analyze()
    expect(analysis.nodeCount).toBeGreaterThan(0)
    expect(analysis.hubs.length).toBeGreaterThan(0)
  })

  it('handles bridge status tool when offline', async () => {
    const bridge = new LLMWikiBridge({ baseUrl: 'http://127.0.0.1:99999' }) // unreachable port
    const isOnline = await bridge.isAvailable()
    expect(isOnline).toBe(false)
  })

  it('resolves @/ path aliases, Python dotted packages, and Rust crate:: imports', () => {
    const allFiles = [
      'src/components/Button.tsx',
      'src/services/user.ts',
      'app/services/order.py',
      'src/models/account.rs',
    ]

    expect(resolveWorkspaceImport('src/components/Button.tsx', '@/services/user', allFiles)).toBe(
      'src/services/user.ts'
    )
    expect(resolveWorkspaceImport('app/main.py', 'app.services.order', allFiles)).toBe(
      'app/services/order.py'
    )
    expect(resolveWorkspaceImport('src/main.rs', 'crate::models::account::Account', allFiles)).toBe(
      'src/models/account.rs'
    )
  })

  it('detects circular dependencies in DependencyGraph and checkInvariants', () => {
    const fileA = parseSourceFileAst('src/a.ts', `import { b } from './b'; export const a = 1;`)
    const fileB = parseSourceFileAst('src/b.ts', `import { a } from './a'; export const b = 2;`)
    const graph = new DependencyGraph([fileA, fileB])

    const analysis = graph.analyze()
    expect(analysis.circularDependencies.length).toBe(1)
    expect(analysis.circularDependencies[0]).toEqual(['src/a.ts', 'src/b.ts', 'src/a.ts'])

    const invariants: InvariantDefinition[] = [
      {
        id: 'no-cycles',
        type: 'invariant',
        title: '禁止循环依赖',
        severity: 'error',
        rules: ['禁止模块循环依赖'],
        constraints: [{ type: 'no_circular_dependency' }],
      },
    ]

    const report = checkInvariants(invariants, graph)
    expect(report.passed).toBe(false)
    expect(report.totalViolations).toBe(1)
  })

  it('supports draft status invariants without failing build', () => {
    const fileUI = parseSourceFileAst('src/ui/view.ts', `import { db } from '../db/client';`)
    const fileDB = parseSourceFileAst('src/db/client.ts', `export const db = {};`)
    const graph = new DependencyGraph([fileUI, fileDB])

    const invariants: InvariantDefinition[] = [
      {
        id: 'draft-rule',
        type: 'invariant',
        title: '草稿守则试运行',
        severity: 'error',
        status: 'draft',
        rules: ['试运行规则'],
        constraints: [{ type: 'deny_import', from: 'src/ui/**', disallowed: ['src/db/**'] }],
      },
    ]

    const report = checkInvariants(invariants, graph)
    expect(report.passed).toBe(true) // draft does not fail build
    expect(report.totalViolations).toBe(0)
    expect(report.draftViolations?.length).toBe(1)
    expect(report.summary.drafts).toBe(1)
  })

  it('resolves module topology and searchLocalWorkspace in standalone mode', () => {
    const graph = buildWorkspaceGraph(process.cwd())
    const astModuleFiles = graph.resolveModuleFiles('ast')
    expect(astModuleFiles.length).toBeGreaterThan(0)

    const dependents = graph.getModuleDependents(astModuleFiles)
    expect(dependents.length).toBeGreaterThan(0)

    const hits = searchLocalWorkspace(process.cwd(), 'DependencyGraph', graph)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0].path).toContain('dependency-graph.ts')

    const skel = generateNeighborhoodSkeleton(process.cwd(), 'src/ast/dependency-graph.ts', graph, 1)
    expect(skel).toContain('Inline Target Skeletons')
    expect(skel).toContain('1-Hop Neighbors Export Signatures')

    const impact = analyzeChangeImpact(process.cwd(), ['src/ast/types.ts'], graph)
    expect(impact.directCallers.length).toBeGreaterThan(0)
    expect(impact.deepAffectedFiles.length).toBeGreaterThan(0)
  })

  it('resolves workspace target_dir via MCP roots capability for VS Code Copilot global MCP', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zhifangsi-roots-test-'))
    try {
      const rootUri = pathToFileURL(tmpDir).href
      expect(fileUriToLocalPath(rootUri)).toBe(path.resolve(tmpDir))
      expect(fileUriToLocalPath('https://example.com/repo')).toBeNull()

      const mockServerWithRoots = {
        getClientCapabilities: () => ({ roots: { listChanged: true } }),
        listRoots: async () => ({ roots: [{ uri: rootUri, name: 'test-ws' }] }),
      }

      // 未显式传 target_dir 时，自动采用客户端 MCP roots
      const fromRoots = await resolveDefaultTargetDir(mockServerWithRoots)
      expect(fromRoots).toBe(path.resolve(tmpDir))

      // 显式传入 target_dir 时优先级最高
      const explicitDir = path.resolve('.')
      const fromExplicit = await resolveDefaultTargetDir(mockServerWithRoots, explicitDir)
      expect(fromExplicit).toBe(explicitDir)

      // 客户端不支持 roots 或 listRoots 失败时安全回退 process.cwd()
      const mockServerNoRoots = {
        getClientCapabilities: () => ({}),
        listRoots: async () => ({ roots: [] }),
      }
      expect(await resolveDefaultTargetDir(mockServerNoRoots)).toBe(process.cwd())

      const mockServerFailingRoots = {
        getClientCapabilities: () => ({ roots: {} }),
        listRoots: async () => {
          throw new Error('roots unsupported')
        },
      }
      expect(await resolveDefaultTargetDir(mockServerFailingRoots)).toBe(process.cwd())
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  it('normalizes MCP roles to gateway (default) or all and supports merged tool options', async () => {
    expect(parseMcpRoleFromArgv([])).toBe('gateway')
    expect(parseMcpRoleFromArgv(['--lean'])).toBe('gateway')
    expect(parseMcpRoleFromArgv(['--role', 'router'])).toBe('gateway')
    expect(parseMcpRoleFromArgv(['--role=worker'])).toBe('gateway')
    expect(parseMcpRoleFromArgv([], { ZHIFANGSI_MCP_ROLE: 'all' })).toBe('all')
    expect(parseMcpRoleFromArgv(['--role', 'all'])).toBe('all')

    const allServer = createZhifangsiMcpServer(new LLMWikiBridge({ baseUrl: 'http://127.0.0.1:99999' }), {
      role: 'all',
    })
    const callHandler = (allServer as any)._requestHandlers.get('tools/call')

    // Structured content emitted on impact & check_invariants
    const impactResp = await callHandler(
      { method: 'tools/call', params: { name: 'zhifangsi_impact', arguments: { files: ['src/ast/types.ts'] } } },
      {}
    )
    expect(impactResp.structuredContent?.targetFiles).toContain('src/ast/types.ts')
    expect(Array.isArray(impactResp.structuredContent?.touchedTopHubs)).toBe(true)

    const checkResp = await callHandler(
      { method: 'tools/call', params: { name: 'zhifangsi_check_invariants', arguments: {} } },
      {}
    )
    expect(typeof checkResp.structuredContent?.passed).toBe('boolean')
    expect(Array.isArray(checkResp.structuredContent?.circularDependencies)).toBe(true)

    // Merged workflow_name inside zhifangsi_module_info
    const wfResp = await callHandler(
      { method: 'tools/call', params: { name: 'zhifangsi_module_info', arguments: { workflow_name: 'non-existent-flow' } } },
      {}
    )
    expect(wfResp.structuredContent?.found).toBe(false)

    // Merged include_bridge inside zhifangsi_map
    const mapResp = await callHandler(
      { method: 'tools/call', params: { name: 'zhifangsi_map', arguments: { include_bridge: true } } },
      {}
    )
    expect(mapResp.structuredContent?.bridgeOnline).toBe(false)
    expect(Array.isArray(mapResp.structuredContent?.bridgeProjects)).toBe(true)
  })

  it('gateway role keeps only 3 meta tools and delegates via invoke/chain', async () => {
    expect(parseMcpRoleFromArgv(['--lean'])).toBe('gateway')
    expect(parseMcpRoleFromArgv(['--role', 'gateway'])).toBe('gateway')

    const server = createZhifangsiMcpServer(new LLMWikiBridge({ baseUrl: 'http://127.0.0.1:99999' }), {
      role: 'gateway',
    })
    const listHandler = (server as any)._requestHandlers.get('tools/list')
    const callHandler = (server as any)._requestHandlers.get('tools/call')

    const gatewayTools = (await listHandler({ method: 'tools/list', params: {} }, {})).tools
    expect(gatewayTools.map((t: any) => t.name).sort()).toEqual([
      'zhifangsi_capabilities',
      'zhifangsi_chain',
      'zhifangsi_invoke',
    ])

    // 常驻上下文体积必须显著小于直连模式
    const allServer = createZhifangsiMcpServer(new LLMWikiBridge({ baseUrl: 'http://127.0.0.1:99999' }), {
      role: 'all',
    })
    const allTools = (await (allServer as any)._requestHandlers.get('tools/list')(
      { method: 'tools/list', params: {} },
      {}
    )).tools
    const gatewayChars = JSON.stringify(gatewayTools).length
    const allChars = JSON.stringify(allTools).length
    expect(gatewayChars).toBeLessThan(allChars * 0.45)

    // capabilities 返回全部 8 个可派发工具
    const caps = await callHandler(
      { method: 'tools/call', params: { name: 'zhifangsi_capabilities', arguments: {} } },
      {}
    )
    expect(caps.structuredContent?.tools).toHaveLength(8)

    // invoke 派发到底层工具
    const invoked = await callHandler(
      {
        method: 'tools/call',
        params: {
          name: 'zhifangsi_invoke',
          arguments: { tool: 'zhifangsi_impact', args: { files: ['src/mcp/tools.ts'] } },
        },
      },
      {}
    )
    expect(invoked.isError).toBeFalsy()
    expect(invoked.structuredContent?.dispatchedTool).toBe('zhifangsi_impact')
    expect(invoked.structuredContent?.targetFiles).toContain('src/mcp/tools.ts')

    // chain 顺序执行多步
    const chained = await callHandler(
      {
        method: 'tools/call',
        params: {
          name: 'zhifangsi_chain',
          arguments: {
            steps: [
              { tool: 'zhifangsi_impact', args: { files: ['src/ast/types.ts'] } },
              { tool: 'zhifangsi_skeleton', args: { target: 'src/ast/types.ts' } },
            ],
          },
        },
      },
      {}
    )
    expect(chained.structuredContent?.steps?.map((s: any) => s.ok)).toEqual([true, true])

    // 未知工具与裸底层工具名都被拦截
    const unknown = await callHandler(
      { method: 'tools/call', params: { name: 'zhifangsi_invoke', arguments: { tool: 'nope' } } },
      {}
    )
    expect(unknown.structuredContent?.error).toBe('unknown_tool')

    const rawTool = await callHandler(
      { method: 'tools/call', params: { name: 'zhifangsi_map', arguments: {} } },
      {}
    )
    expect(rawTool.structuredContent?.error).toBe('gateway_meta_only')
  })
})
