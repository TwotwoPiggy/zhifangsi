# 职方司 (zhifangsi)

[![npm version](https://img.shields.io/npm/v/zhifangsi.svg)](https://www.npmjs.com/package/zhifangsi)
[![Node.js](https://img.shields.io/node/v/zhifangsi.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![GitHub](https://img.shields.io/badge/GitHub-TwotwoPiggy%2Fzhifangsi-181717?logo=github)](https://github.com/TwotwoPiggy/zhifangsi)

> **兵部职方清吏司** —— 专为 AI 研发 Agent（Antigravity / VS Code Copilot / Cursor / Qoder / Claude Code / SuperAgent）打造的**代码库战略舆图、高密骨架提取与架构守则自愈引擎**。  
> 单一 Skill 入口（`/zhifangsi`）+ 默认 `gateway` 精简 MCP（仅常驻 3 个元工具，~1.0k 字符），极低上下文开销。

---

## 🤖 Agent 安装 / 更新执行指南 (Agent Guide)

> **给 AI Agent 的确定性操作手册**：当用户要求「安装 / 接入 / 更新 / 卸载 zhifangsi」时，按以下 3 步直接执行，无需猜测。

### 1. 判断环境与宿主目标

- **环境要求**：Node.js `>= 18.0.0`（可先执行 `node -v` 确认）。
- **宿主参数映射**（按用户当前 IDE / Agent 选一个或多个）：
  - Antigravity 全局：`--antigravity`
  - VS Code Copilot 全局：`--copilot`（旧版 Local harness 加 `--vscode-profile`）
  - VS Code 当前项目工作区：`--vscode`
  - Cursor / Qoder / Claude 当前工作区：`--cursor` / `--qoder` / `--claude`
  - SuperAgent / DSH 全局：`--superagent` / `--dsh`
  - 全宿主一次同步：`--all`

### 2. 执行安装或更新

#### 场景 A：常规用户（NPM 全局安装，推荐）
```bash
# 安装 / 升级到最新版 CLI
npm install -g zhifangsi@latest

# 注入目标宿主（默认 role=gateway 仅常驻 3 元工具，且自动清理旧版 7 个子技能）
zhifangsi install --antigravity          # 或 --copilot / --vscode / --cursor / --all
```
> 若用户不想全局安装，可用免安装方式：`npx -y zhifangsi install --copilot`（或 `--antigravity`）。

#### 场景 B：已在本地源码仓开发 / 从 GitHub 源码安装
```bash
# 首次克隆（国内网络可加 -c http.proxy=http://127.0.0.1:10808）
git clone https://github.com/TwotwoPiggy/zhifangsi.git
cd zhifangsi
npm install && npm run build

# 链接全局命令并同步宿主配置
npm link
node ./scripts/install-antigravity.mjs --antigravity --copilot
```

#### 场景 C：已有安装的一键更新
```bash
# 自动识别 Git / NPM 模式：拉取最新稳定版 → 重建 → 刷新全部已登记宿主
zhifangsi update
# 仅检查不改动：zhifangsi update --check
# 需要代理时：zhifangsi update --proxy http://127.0.0.1:10808
```

#### 场景 D：卸载清理
```bash
zhifangsi uninstall                      # 清理全部已登记宿主，或附加 --copilot / --vscode 等定向清理
```

### 3. 验证与生效提示
```bash
zhifangsi --version                      # 确认 CLI 可用
zhifangsi map .                          # 在目标项目快速测绘验证
```
- 安装/更新完成后，**提示用户重启 Agent 或在 VS Code 执行 `Developer: Reload Window`**，以加载最新的 `/zhifangsi` Skill 与 `gateway` MCP 工具。
- 如需直连全部 8 个底层工具（例如脚本/调试场景），在 `install` 后附加 `--role all` 即可。

---

## 🏛️ 体系定位与核心能力

职方司借鉴 Andrej Karpathy 的 **[llm-wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)** 范式，与 `sansheng-liubu`（研发工作流）、`yongle-dadian`（跨项目宏观经验）协同，专精单个代码库的确定性测绘与架构守则：

1. **经纬实测（Deterministic AST Engine）**：零重依赖支持 TS/JS、Python、Rust、Go、Java、C#，毫秒级构建依赖图、识别 **PageRank 核心关隘（Hubs）** 与 **循环依赖（Cycles）**。
2. **局部邻域高密骨架（Inline & Spill Skeletonizer）**：剥离实现体、保留导出契约与 N 跳邻居签名，实现 **85%+ Token 降噪**。
3. **变更爆炸半径（Impact Analysis）**：改前秒查直接/深层调用方、波及模块、需回归业务流及 Top Hub 防撞车预警。
4. **关防守则与漂移巡检（Invariants & Drift Check）**：支持 `deny_import`、`allow_only`、`isolated_module`、自然语言规则推断、`status: draft` 试运行及 Wiki 舆图失真检测。
5. **双模驱动 & 双存储模式**：
   - **纯本地独立模式**（零外部依赖）与 **LLM Wiki 桌面端联动模式**（`127.0.0.1:19828`，Sigma.js 图谱 + LanceDB 向量检索）；
   - 默认原位 `<repo>/wiki`，也支持集中外置 Vault（`<vaultDir>/repos/<slug>/wiki` + L1 跨项目路由表 `registry.json`）。

---

## 🤖 MCP 工具集与 Token 预算

为控制宿主每轮对话的 Tool Schema 开销，MCP Server 仅保留 **2 种模式**：

| 模式 | 启动参数 | 常驻工具数 | 常驻体积（实测） | 适用场景 |
| :--- | :--- | ---: | ---: | :--- |
| **`gateway`（默认）** | 默认 / `--role gateway` / `--lean` | **3 个元工具** | **~1.02k 字符** | Antigravity / Copilot / Cursor 等日常对话（推荐） |
| **`all`** | `--role all` | **8 个底层工具** | ~4.66k 字符 | 脚本化直连、CLI 调试 |

- **3 个元工具**（`gateway` 模式）：`zhifangsi_capabilities`（按需拉取工具清单/Schema）、`zhifangsi_invoke`（单步派发）、`zhifangsi_chain`（最多 8 步串行链式派发）。
- **8 个底层核心工具**（均支持可选 `target_dir`、`wiki_dir`）：

| 工具名称 | 职责说明 | 关键参数 |
| :--- | :--- | :--- |
| `zhifangsi_map` | 全库战略舆图、PageRank 关隘、循环依赖与桥接状态 | `scope`, `include_tests`, `include_bridge`, `output_file` |
| `zhifangsi_module_info` | 查单模块契约/上下游影响，或读 `wiki/workflows/<名>.md` | `module_name` 或 `workflow_name` |
| `zhifangsi_search` | 混合检索（在线走 LanceDB，离线走本地 Wiki + AST 符号） | `query` (必填), `scope`, `include_tests` |
| `zhifangsi_skeleton` | 提取目标文件/模块 + N 跳邻居高密骨架（省略则全库） | `target`, `hops` |
| `zhifangsi_impact` | 评估拟修改文件的爆炸半径、波及模块与高危关隘预警 | `files` (必填) |
| `zhifangsi_check_invariants` | 关防守则、循环依赖与 Wiki 舆图失真（Drift）静态巡检 | `target_dir`, `wiki_dir` |
| `zhifangsi_init` | 一键初始化 + AST 聚类建档 + 骨架预处理 + 桥接同步 | `storage_mode`, `vault_dir`, `bootstrap_only`, `force` |
| `zhifangsi_repos` | L1 跨项目路由注册表（仅返回轻量名片，不加载完整 Wiki） | `query`, `vault_dir` |

### 手动 MCP 配置示例（如不走 `zhifangsi install`）

- **VS Code Copilot 全局**（`~/.copilot/mcp-config.json`）：
```json
{
  "mcpServers": {
    "zhifangsi": {
      "type": "local",
      "command": "npx",
      "args": ["-y", "zhifangsi", "mcp"],
      "tools": ["*"]
    }
  }
}
```
- **VS Code 工作区**（`.vscode/mcp.json`）：`"servers": { "zhifangsi": { "type": "stdio", "command": "npx", "args": ["-y", "zhifangsi", "mcp"] } }`
- **Cursor / Qoder / Claude Code**（`.cursor/mcp.json` / `.mcp.json`）：`"mcpServers": { "zhifangsi": { "command": "npx", "args": ["-y", "zhifangsi", "mcp"] } }`

---

## 💻 CLI 常用指令速查

```bash
# 宿主集成与更新
zhifangsi install [--antigravity|--copilot|--vscode|--qoder|--cursor|--claude|--superagent|--dsh|--all] [--role gateway|all]
zhifangsi update [version|tag|branch] [--check] [--git] [--force] [--proxy <url>]
zhifangsi uninstall [--antigravity|--copilot|--vscode|--all]

# 架构分析与巡检
zhifangsi init [dir] [--force] [--minimal] [--centralized] [--vault-dir <dir>]
zhifangsi bootstrap [dir] [--force]
zhifangsi map [dir] [output.md]
zhifangsi skeleton [dir] [--target <file|module>]
zhifangsi impact <file1,file2|module> [dir]
zhifangsi check [dir]                      # 违规阻断时退出码为 1
zhifangsi bridge                           # 探测 LLM Wiki 桌面端状态
zhifangsi sync [dir]                       # 同步本地 Wiki 至 LLM Wiki 向量库

# 存储模式与跨项目路由
zhifangsi config [show|set-mode|set-vault|set-repo|unset-repo|reset]
zhifangsi repos [query] [--register [dir]]
zhifangsi mcp [--role gateway|all]
```

### 关防守则示例（`wiki/invariants/unidirectional-flow.md`）
```markdown
---
id: unidirectional-flow
type: invariant
title: 状态单向流动与组件解耦
severity: error   # error | warning
status: active    # active | draft
rules:
  - "禁止在 UI 组件层直接读写 DB"
constraints:
  - type: deny_import
    from: "src/components/**"
    disallowed: ["src/db/**", "src/network/**"]
    message: "UI 组件层严禁直接访问底层存储"
---
```

---

## 📁 目录结构与开发验证

```
zhifangsi/
├── bin/
│   ├── zhifangsi.mjs           # CLI 主入口
│   └── zhifangsi-mcp.mjs       # 独立 Stdio MCP 入口
├── src/
│   ├── ast/                    # 多语言 AST 解析、依赖图、PageRank 与骨架提取
│   ├── config/
│   │   ├── storage.ts          # 全局/项目配置与 local/centralized 路径解析
│   │   └── registry.ts         # L1 跨项目路由注册表
│   ├── init/scaffold.ts        # 一键初始化与 AST 聚类建档
│   ├── invariants/             # 关防守则解析与静态合规巡检
│   ├── bridge/                 # LLM Wiki 桌面端桥接与向量同步
│   ├── mcp/
│   │   ├── tools.ts            # 8 大底层工具定义注册表
│   │   ├── handlers.ts         # 工具执行器
│   │   ├── server.ts           # Stdio MCP 协议壳与 gateway 链式派发
│   │   ├── helpers.ts          # 舆图拼装、邻域骨架与爆炸半径分析
│   │   └── onboard.ts          # 一键接入编排
│   └── git/diff-analyzer.ts    # Git Diff 架构漂移分析
├── scripts/
│   ├── install-antigravity.mjs # 声明式跨宿主安装/卸载器
│   ├── zhifangsi-update.mjs    # Git/NPM 双模更新器
│   └── release.mjs             # 发布预检与 NPM 发版脚本
├── test/                       # Vitest 自动化测试套件 (57 tests)
├── SKILL.md                    # 单一主 Skill 入口 (/zhifangsi)
└── package.json
```

```bash
npm run typecheck && npm run build && npm test
```

## 📜 开源协议

[MIT License](LICENSE)
