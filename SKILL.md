---
name: zhifangsi
description: 兵部职方司：代码库战略舆图、高密骨架提取、变更爆炸半径、架构守则巡检、冷启动建档与 LLM Wiki 联动（单 Skill 统一入口）。
---

# 兵部职方司 (Zhifangsi)

职方司负责代码库架构测绘与自愈：AST 实测拓扑、核心关隘（Hubs）、高密骨架、变更影响面、架构守则巡检与 LLM Wiki 桌面端（`127.0.0.1:19828`）联动。

## 一、常用场景与快速路由

| 意图 / 触发词 | 优先 MCP 工具（gateway 用 `zhifangsi_invoke`） | 备用 CLI |
| :--- | :--- | :--- |
| 全库舆图 / 关隘 / 桥接状态 | `zhifangsi_map`（`include_bridge: true` 可附带桥接项目） | `zhifangsi map [dir]` / `zhifangsi bridge` |
| 模块契约 / 业务流时序追踪 | `zhifangsi_module_info`（传 `module_name` 或 `workflow_name`） | — |
| 语义/符号混合检索 | `zhifangsi_search` | — |
| 提取高密代码骨架（85%+ 降噪） | `zhifangsi_skeleton`（支持 `target` + `hops`） | `zhifangsi skeleton [dir] --target <path>` |
| 变更爆炸半径 / 防并发撞车 | `zhifangsi_impact` | `zhifangsi impact <files> [dir]` |
| 架构守则 / 循环依赖 / 漂移巡检 | `zhifangsi_check_invariants` | `zhifangsi check [dir]` |
| 一键初始化 / 冷启动 AST 建档 | `zhifangsi_init`（`bootstrap_only: true` 仅重跑建档） | `zhifangsi init [dir]` / `zhifangsi bootstrap [dir]` |
| 跨项目 L1 路由名片 | `zhifangsi_repos` | `zhifangsi repos [query]` |
| 同步 Wiki 至 LLM Wiki 向量库 | — | `zhifangsi sync [dir]` |
| 检查更新 / 升级职方司 | — | `zhifangsi update [--check] [--proxy <url>]` |

## 二、MCP 两种暴露模式（默认 `gateway`）

| 模式 | 启动参数 | 常驻工具数 | 适用场景 |
| :--- | :--- | ---: | :--- |
| **`gateway`（默认）** | 默认 / `--role gateway` / `--lean` | **3 个元工具**（~1.0k 字符） | 日常 Agent / Copilot / Antigravity（省 Token） |
| **`all`** | `--role all` | **8 个直连工具** | 脚本化调用、CLI 调试 |

`gateway` 模式通过 3 个元工具按需派发全部 8 个底层工具：
- `zhifangsi_capabilities`：列出 8 个底层工具清单，传 `{ tool, detail: "schema" }` 按需拉取完整入参契约。
- `zhifangsi_invoke`：`{ tool, args }` 派发单个底层工具（如 `{ tool: "zhifangsi_impact", args: { files: ["src/mcp/server.ts"] } }`）。
- `zhifangsi_chain`：批量串行派发（最多 8 步，如 `impact → skeleton → check_invariants`）。

## 三、关键执行规范

1. **改前看影响，改后做巡检**：修改核心文件前优先走 `zhifangsi_impact` + `zhifangsi_skeleton`；重构或提交前跑 `zhifangsi_check_invariants`，区分 `[错误 ERROR]`（硬红线）与 `[告警 WARN]`。
2. **初始化与存储模式**：`zhifangsi_init` 默认遵循全局/项目配置（默认原位 `<repo>/wiki`）；用户要求不污染业务仓时传 `storage_mode: "centralized"`。按返回 `bridgeState`（`synced` / `online-unmounted` / `offline`）给出极简下一步。
3. **版本升级**：通过 `zhifangsi update`（或 `node ./scripts/zhifangsi-update.mjs`）自动识别 Git/NPM 模式更新、重建并重新同步各宿主配置；网络受限时附加 `--proxy http://127.0.0.1:10808`。

## 四、CLI 与宿主接入速查

```bash
npm install -g zhifangsi
zhifangsi install [--antigravity|--copilot|--vscode|--qoder|--cursor|--claude|--superagent|--dsh|--all]
zhifangsi uninstall [--antigravity|--copilot|--vscode|--all]
zhifangsi config [show|set-mode|set-vault|set-repo|unset-repo|reset]
zhifangsi mcp [--role gateway|all]
```
