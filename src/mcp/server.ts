import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { LLMWikiBridge } from '../bridge/client.js'
import { executeZhifangsiTool } from './handlers.js'
import {
  ZHIFANGSI_TOOL_DEFINITIONS,
  ZHIFANGSI_TOOL_NAMES,
  findZhifangsiToolDefinition,
} from './tools.js'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

const __serverFilename = fileURLToPath(import.meta.url)
const __serverDirname = path.dirname(__serverFilename)

function readServerPackageVersion(): string {
  try {
    const pkgPath = path.resolve(__serverDirname, '..', '..', 'package.json')
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
    return typeof pkg.version === 'string' && pkg.version ? pkg.version : '1.2.0'
  } catch {
    return '1.2.0'
  }
}

export function fileUriToLocalPath(uri: string): string | null {
  if (!uri || typeof uri !== 'string') return null
  const trimmed = uri.trim()
  if (!trimmed.toLowerCase().startsWith('file://')) return null
  try {
    return path.resolve(fileURLToPath(trimmed))
  } catch {
    return null
  }
}

export async function resolveDefaultTargetDir(
  server: Pick<Server, 'getClientCapabilities' | 'listRoots'>,
  explicitTargetDir?: unknown
): Promise<string> {
  if (typeof explicitTargetDir === 'string' && explicitTargetDir.trim()) {
    return path.resolve(explicitTargetDir.trim())
  }

  try {
    const caps = server.getClientCapabilities?.()
    if (caps?.roots && typeof server.listRoots === 'function') {
      let timer: ReturnType<typeof setTimeout> | undefined
      const result = await Promise.race([
        server.listRoots().catch(() => null),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), 1500)
        }),
      ]).finally(() => {
        if (timer) clearTimeout(timer)
      })

      if (result && Array.isArray(result.roots)) {
        for (const root of result.roots) {
          const localPath = fileUriToLocalPath(root?.uri)
          if (localPath && fs.existsSync(localPath)) {
            return localPath
          }
        }
      }
    }
  } catch {
    // 静默降级至环境变量或当前工作目录
  }

  if (process.env.ZHIFANGSI_WORKSPACE_DIR && process.env.ZHIFANGSI_WORKSPACE_DIR.trim()) {
    return path.resolve(process.env.ZHIFANGSI_WORKSPACE_DIR.trim())
  }

  return process.cwd()
}

export type ZhifangsiMcpRole = 'gateway' | 'all'

export const VALID_MCP_ROLES: readonly ZhifangsiMcpRole[] = ['gateway', 'all']

export interface ZhifangsiMcpServerOptions {
  role?: ZhifangsiMcpRole
}

/**
 * gateway（默认）对外只暴露 3 个元工具（~1.0k 字符），
 * 其余 8 个底层工具通过 `zhifangsi_capabilities` 按需拉取契约并经 `zhifangsi_invoke` / `zhifangsi_chain` 派发。
 */
export const GATEWAY_META_TOOLS = [
  'zhifangsi_capabilities',
  'zhifangsi_invoke',
  'zhifangsi_chain',
] as const

const GATEWAY_META_TOOL_SET = new Set<string>(GATEWAY_META_TOOLS)

export function listGatewayDelegatableTools(): string[] {
  return ZHIFANGSI_TOOL_NAMES.filter((n) => !GATEWAY_META_TOOL_SET.has(n))
}

export function parseMcpRole(raw?: string | null): ZhifangsiMcpRole {
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (normalized === 'all') return 'all'
  // 默认及历史别名（gateway / lean / chained / router / worker / readonly）统一收敛到省 Token 的 gateway 模式
  return 'gateway'
}

export function parseMcpRoleFromArgv(
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env
): ZhifangsiMcpRole {
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (token === '--role' && argv[i + 1]) {
      return parseMcpRole(argv[i + 1])
    }
    if (token.startsWith('--role=')) {
      return parseMcpRole(token.slice('--role='.length))
    }
  }
  if (argv.includes('--lean') || argv.includes('--chained')) {
    return 'gateway'
  }
  return parseMcpRole(env.ZHIFANGSI_MCP_ROLE)
}

export function isToolAllowedForRole(toolName: string, role: ZhifangsiMcpRole): boolean {
  if (role === 'all') return ZHIFANGSI_TOOL_NAMES.includes(toolName)
  return GATEWAY_META_TOOL_SET.has(toolName) || ZHIFANGSI_TOOL_NAMES.includes(toolName)
}

function buildGatewayMetaTools() {
  return {
    tools: [
      {
        name: 'zhifangsi_capabilities',
        description: '列出可派发工具清单（name + 一行用途），或拉取指定工具的完整入参契约。',
        inputSchema: {
          type: 'object',
          properties: {
            tool: { type: 'string', description: '可选，仅返回该工具的完整契约' },
            detail: {
              type: 'string',
              enum: ['summary', 'schema'],
              description: 'summary=清单（默认）；schema=附带完整 inputSchema',
            },
          },
        },
      },
      {
        name: 'zhifangsi_invoke',
        description:
          '链式派发：按工具名把一次职方司查询/操作转发给底层工具，直接返回其结果。工具名不确定时先调 zhifangsi_capabilities。',
        inputSchema: {
          type: 'object',
          properties: {
            tool: { type: 'string', description: '底层工具名，如 zhifangsi_impact' },
            args: {
              type: 'object',
              description: '底层工具入参（缺省自动解析 MCP Roots / cwd）',
              additionalProperties: true,
            },
          },
          required: ['tool'],
        },
      },
      {
        name: 'zhifangsi_chain',
        description: '批量链式派发：串行执行多步职方司工具并累积上下文（如 impact→skeleton→check）。',
        inputSchema: {
          type: 'object',
          properties: {
            steps: {
              type: 'array',
              description: '有序步骤数组，每步 {tool, args}，最多 8 步',
              items: {
                type: 'object',
                properties: {
                  tool: { type: 'string' },
                  args: { type: 'object', additionalProperties: true },
                },
                required: ['tool'],
              },
            },
          },
          required: ['steps'],
        },
      },
    ],
  }
}

export function createZhifangsiMcpServer(
  bridge = new LLMWikiBridge(),
  options: ZhifangsiMcpServerOptions = {}
) {
  const role: ZhifangsiMcpRole = parseMcpRole(options.role)

  const server = new Server(
    {
      name: 'zhifangsi',
      version: readServerPackageVersion(),
    },
    {
      capabilities: {
        tools: {},
      },
    }
  )

  const execCtx = {
    bridge,
    resolveTargetDir: (explicitTargetDir?: unknown) => resolveDefaultTargetDir(server, explicitTargetDir),
  }

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    if (role === 'gateway') {
      return buildGatewayMetaTools()
    }
    return { tools: ZHIFANGSI_TOOL_DEFINITIONS }
  })

  function errorResult(text: string, error: string, extra: Record<string, unknown> = {}) {
    return {
      isError: true,
      content: [{ type: 'text', text }],
      structuredContent: { error, role, ...extra },
    }
  }

  async function dispatchTool(
    rawName: unknown,
    rawArgs: unknown
  ): Promise<{ name: string; result: any } | { error: any }> {
    const toolName = typeof rawName === 'string' ? rawName.trim() : ''
    if (!toolName) {
      return { error: errorResult('缺少 `tool` 参数。', 'missing_tool') }
    }
    if (!ZHIFANGSI_TOOL_NAMES.includes(toolName)) {
      return {
        error: errorResult(
          `未知工具 \`${toolName}\`。可派发工具：${listGatewayDelegatableTools().join(', ')}`,
          'unknown_tool',
          { tool: toolName, availableTools: listGatewayDelegatableTools() }
        ),
      }
    }
    const args =
      rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
        ? (rawArgs as Record<string, any>)
        : {}
    return { name: toolName, result: await executeZhifangsiTool(toolName, args, execCtx) }
  }

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params

    if (role === 'gateway') {
      if (name === 'zhifangsi_capabilities') {
        const wantSchema = args.detail === 'schema'
        const only = args.tool ? String(args.tool).trim() : ''
        const selected = listGatewayDelegatableTools().filter((n) => !only || n === only)
        if (only && selected.length === 0) {
          return errorResult(
            `未知工具 \`${only}\`。可派发工具：${listGatewayDelegatableTools().join(', ')}`,
            'unknown_tool',
            { tool: only }
          )
        }
        const payload = selected.map((n) => {
          const def = findZhifangsiToolDefinition(n)
          return wantSchema
            ? { name: n, summary: def?.summary ?? '', description: def?.description ?? '', inputSchema: def?.inputSchema }
            : { name: n, summary: def?.summary ?? '' }
        })
        return {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          structuredContent: { role, detail: wantSchema ? 'schema' : 'summary', tools: payload },
        }
      }

      if (name === 'zhifangsi_invoke') {
        const dispatched = await dispatchTool(args.tool, args.args)
        if ('error' in dispatched) return dispatched.error
        return {
          ...dispatched.result,
          structuredContent: {
            ...(dispatched.result?.structuredContent ?? {}),
            dispatchedTool: dispatched.name,
          },
        }
      }

      if (name === 'zhifangsi_chain') {
        const steps = Array.isArray(args.steps) ? args.steps : []
        if (steps.length === 0) {
          return errorResult('`steps` 不能为空。', 'missing_steps')
        }
        if (steps.length > 8) {
          return errorResult('单次链式派发最多 8 步，请拆分调用。', 'too_many_steps', { steps: steps.length })
        }
        const results: any[] = []
        for (let i = 0; i < steps.length; i++) {
          const step = steps[i] ?? {}
          const dispatched = await dispatchTool(step.tool, step.args)
          if ('error' in dispatched) {
            results.push({ step: i + 1, tool: step.tool, ok: false, error: dispatched.error.structuredContent })
            return {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: `链式派发在第 ${i + 1} 步失败：${dispatched.error.content?.[0]?.text ?? '未知错误'}`,
                },
                { type: 'text', text: JSON.stringify({ steps: results }, null, 2) },
              ],
              structuredContent: { error: 'chain_failed', failedStep: i + 1, steps: results },
            }
          }
          results.push({
            step: i + 1,
            tool: dispatched.name,
            ok: true,
            content: dispatched.result?.content ?? [],
            structuredContent: dispatched.result?.structuredContent,
          })
        }
        return {
          content: [
            { type: 'text', text: `链式派发完成（${results.length} 步）。` },
            { type: 'text', text: JSON.stringify({ steps: results }, null, 2) },
          ],
          structuredContent: { role, steps: results },
        }
      }

      return errorResult(
        `gateway 模式仅接受 ${GATEWAY_META_TOOLS.join(' / ')}；其余工具请通过 zhifangsi_invoke 派发。`,
        'gateway_meta_only',
        { tool: name }
      )
    }

    return executeZhifangsiTool(name, args as Record<string, any>, execCtx)
  })

  return server
}

export async function runZhifangsiMcpServer(options: ZhifangsiMcpServerOptions = {}) {
  const role = options.role ?? parseMcpRoleFromArgv(process.argv.slice(2))
  const server = createZhifangsiMcpServer(new LLMWikiBridge(), { role })
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
) {
  runZhifangsiMcpServer().catch((err) => {
    console.error('[Zhifangsi MCP Error]', err)
    process.exit(1)
  })
}
