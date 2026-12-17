/**
 * 职方司 MCP 工具注册表（8 大核心底层工具）
 *
 * 设计要点（Token 预算控制）：
 * - 默认 `gateway` 模式仅常驻 3 个元工具（~1.0k 字符），详细契约通过 `zhifangsi_capabilities` 按需拉取；
 * - `all` 模式直连暴露以下 8 个高内聚底层工具（原 bootstrap / bridge_status / workflow_trace 已合并）。
 */

export interface ZhifangsiMcpToolDefinition {
  name: string
  description: string
  /** gateway 模式下发往上下文的一行清单（≤ 90 字符） */
  summary: string
  inputSchema: Record<string, any>
}

const targetDir = (desc = '代码库根路径，缺省由 MCP Roots 或 cwd 解析') => ({
  type: 'string',
  description: desc,
})

const wikiDir = () => ({
  type: 'string',
  description: '可选，自定义 wiki 目录；缺省按配置自动解析',
})

export const ZHIFANGSI_TOOL_DEFINITIONS: ZhifangsiMcpToolDefinition[] = [
  {
    name: 'zhifangsi_map',
    summary: '全库战略舆图：Top PageRank 关隘、循环依赖、模块/守则清单及 LLM Wiki 桥接状态',
    description:
      '获取并生成当前代码库的职方司全景战略舆图（PageRank 核心关隘、循环依赖预警、模块/业务流/守则清单，可选附带 LLM Wiki 桌面端桥接项目状态并持久化保存）。',
    inputSchema: {
      type: 'object',
      properties: {
        target_dir: targetDir(),
        wiki_dir: wikiDir(),
        scope: {
          type: 'string',
          description: '可选，限定测绘的源码子目录（如 src）以裁剪大仓库噪音',
        },
        include_tests: {
          type: 'boolean',
          description: '可选，是否在核心枢纽榜单中包含测试/示例文件，默认 false',
        },
        include_bridge: {
          type: 'boolean',
          description: '可选，是否附带 LLM Wiki 桌面端（127.0.0.1:19828）详细桥接项目清单，默认 false',
        },
        output_file: {
          type: 'string',
          description: '可选，舆图 Markdown 保存路径，如 CODEBASE_MAP.md',
        },
      },
    },
  },
  {
    name: 'zhifangsi_module_info',
    summary: '模块契约或业务流时序：查模块职责/导出/影响闭包，或查 wiki/workflows/<名>.md',
    description:
      '查询特定模块的职责定义、导出 API 签名契约与深度依赖影响范围；传 workflow_name 时读取对应业务流的端到端调用时序。',
    inputSchema: {
      type: 'object',
      properties: {
        module_name: {
          type: 'string',
          description: '模块名称或源码子目录，如 ast、invariants、src/bridge（与 workflow_name 二选一）',
        },
        workflow_name: {
          type: 'string',
          description: '可选，业务流名称（如 ingest-pipeline），传入时读取 wiki/workflows/<名称>.md',
        },
        target_dir: targetDir(),
        wiki_dir: wikiDir(),
      },
    },
  },
  {
    name: 'zhifangsi_search',
    summary: '混合检索：在线走 LLM Wiki LanceDB，离线回退本地 Wiki + AST 导出符号',
    description:
      '在代码库知识舆图中检索。LLM Wiki 桌面端在线时走 LanceDB 混合检索，离线自动回退到本地 Wiki + AST 导出符号检索。',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: '检索关键词、符号名或意图描述',
        },
        scope: {
          type: 'string',
          description: '可选，限定检索的子目录范围（如 src/ast）',
        },
        include_tests: {
          type: 'boolean',
          description: '可选，是否取消对测试/示例文件的检索降权，默认 false',
        },
        target_dir: targetDir(),
        wiki_dir: wikiDir(),
      },
      required: ['query'],
    },
  },
  {
    name: 'zhifangsi_check_invariants',
    summary: '架构守则巡检：越权调用、非法依赖、循环依赖与 Wiki 舆图失真 (Drift)',
    description:
      '对代码库执行架构关防守则（Invariants）静态合规检查，检测跨层越权调用、非法依赖、循环依赖及 Wiki 舆图失真（Drift）。',
    inputSchema: {
      type: 'object',
      properties: {
        target_dir: targetDir(),
        wiki_dir: wikiDir(),
      },
    },
  },
  {
    name: 'zhifangsi_skeleton',
    summary: '高密骨架：目标文件/模块 + N 跳邻居导出契约（85%+ Token 降噪）',
    description:
      '基于局部性原理提取代码高信息密度骨架（85%+ Token 降噪）。指定 target 时内联目标骨架与 N 跳邻居契约，省略时提取全库骨架。',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: '可选，目标文件路径或模块名（如 src/ast/parser.ts 或 ast）；省略则提取全库骨架',
        },
        hops: {
          type: 'number',
          description: '可选，局部邻域展开跳数，默认为 1',
        },
        target_dir: targetDir(),
        wiki_dir: wikiDir(),
      },
    },
  },
  {
    name: 'zhifangsi_impact',
    summary: '爆炸半径：拟改文件的直接/深层调用方、波及模块、回归业务流、Hub 撞车预警',
    description:
      '评估拟修改文件的变更爆炸半径、波及模块、建议回归验证的业务流水线，并检测是否触碰高 PageRank 核心关隘。',
    inputSchema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: { type: 'string' },
          description: '拟修改的文件路径或模块名称列表',
        },
        target_dir: targetDir(),
        wiki_dir: wikiDir(),
      },
      required: ['files'],
    },
  },
  {
    name: 'zhifangsi_init',
    summary: '一键初始化与冷启动建档：schema / wiki 骨架 / AST 模块聚类 / 骨架预处理 / 桥接同步',
    description:
      '一键初始化项目架构知识库并接入 LLM Wiki；设置 bootstrap_only=true 时仅执行 AST 拓扑聚类生成 wiki/modules/*.md。',
    inputSchema: {
      type: 'object',
      properties: {
        target_dir: targetDir(),
        wiki_dir: wikiDir(),
        storage_mode: {
          type: 'string',
          enum: ['local', 'centralized'],
          description: 'local（原位 <repo>/wiki）或 centralized（集中外置不污染业务仓）',
        },
        vault_dir: {
          type: 'string',
          description: '可选，集中外置模式的 Vault 根目录',
        },
        bootstrap_only: {
          type: 'boolean',
          description: '可选，仅执行 AST 拓扑聚类建档（原 zhifangsi_bootstrap），默认 false',
        },
        force: { type: 'boolean', description: '是否覆盖已存在的架构文件与模块档案，默认 false' },
        bootstrap: { type: 'boolean', description: '是否同时做 AST 聚类建档，默认 true' },
        prep_sources: { type: 'boolean', description: '是否做骨架预处理并抄送 CODEBASE_MAP，默认 true' },
        generate_map: { type: 'boolean', description: '是否顺带测绘生成 CODEBASE_MAP.md，默认 true' },
        auto_sync: { type: 'boolean', description: '在线且已挂载时自动推送向量索引，默认 true' },
      },
    },
  },
  {
    name: 'zhifangsi_repos',
    summary: 'L1 路由寻址：跨项目轻量名片（slug / 源码路径 / Wiki 路径 / 职责 / 模块）',
    description:
      '查询 L1 跨项目路由注册表（仅返回各项目轻量名片，不加载完整 Wiki），适用于多仓路由先定位目标 Repo。',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: '可选，按项目名、职责、技术栈、模块名或关键词筛选',
        },
        vault_dir: {
          type: 'string',
          description: '可选，指定集中外置 Vault 根目录（缺省使用全局配置）',
        },
      },
    },
  },
]

export const ZHIFANGSI_TOOL_NAMES: string[] = ZHIFANGSI_TOOL_DEFINITIONS.map((t) => t.name)

export function findZhifangsiToolDefinition(name: string): ZhifangsiMcpToolDefinition | undefined {
  return ZHIFANGSI_TOOL_DEFINITIONS.find((t) => t.name === name)
}
