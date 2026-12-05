# Wiki Schema — Codebase Map & Living Architecture

## Page Types

| Type | Directory | Purpose |
|------|-----------|---------|
| entity | wiki/entities/ | 核心实体、数据结构、数据库表、共享状态接口 |
| concept | wiki/concepts/ | 核心概念、架构模式、领域原理、关键算法 |
| source | wiki/sources/ | 代码分析源、设计白皮书、技术规范、外部参考文档 |
| query | wiki/queries/ | 架构疑问、技术债务追踪、待调研重构项 |
| comparison | wiki/comparisons/ | 方案横向对比、选型评估、历史重构对比 |
| synthesis | wiki/synthesis/ | 跨模块架构总结、全景推演、里程碑结论 |
| module | wiki/modules/ | 业务子系统、服务、组件、核心包 (Module) 职责与导出 |
| workflow | wiki/workflows/ | 跨模块端到端业务流、数据时序流水线 (Workflow) |
| invariant | wiki/invariants/ | 关防守则、架构不变量、依赖禁令与合规准则 |
| adr | wiki/adr/ | 架构决策记录 (Architecture Decision Records) |

## Naming Conventions

- Files: `kebab-case.md`
- Modules: 模块或包名小写中划线 (如 `auth-service.md`, `storage-engine.md`, `batch-play.md`)
- Workflows: 动作或业务流命题 (如 `user-login-flow.md`, `command-dispatch.md`)
- Invariants: `NNN-kebab-slug.md` (如 `001-unidirectional-data-flow.md`, `002-ui-layer-isolation.md`)
- ADRs: `adr-NNN-slug.md` (如 `adr-001-lancedb-vector-store.md`, `adr-002-tauri-migration.md`)
- Entities / Concepts: 标准名称 (如 `chat-session.md`, `pagerank-algorithm.md`)

## Frontmatter 契约

所有页面均需包含基础 YAML Frontmatter：

```yaml
---
type: module | workflow | invariant | adr | concept | entity | source | query | comparison | synthesis | overview
title: 页面标题名称
tags: []
related: []
created: YYYY-MM-DD
updated: YYYY-MM-DD
---
```

### Module (模块页专属字段)
```yaml
path: "src/path/to/module"       # 对应源码主目录或入口文件
layer: core | api | service | ui | infra | data | util # 所在架构层
exports: []                      # 核心导出 API / 类 / 接口
dependencies: []                 # 所依赖的模块页面或子系统
entrypoints: []                  # 主入口文件列表
```

### Workflow (业务流水线专属字段)
```yaml
trigger: "用户交互 / 定时触发 / API 路由"
participants: []                 # 参与该时序的模块列表
steps: []                        # 关键执行步骤与时序
state_changes: []                # 核心持久化状态变更
```

### Invariant (关防守则 / 不变量专属字段)
```yaml
severity: error | warning        # 违规严重级别
status: active | draft           # 守则状态 (draft 为试运行草稿，不阻断构建)
rules:                           # 自然语言守则声明
  - "禁止在 UI 组件层直接发起底层 DB 或跨层网络请求"
affected_modules: []             # 受此守则约束的模块页面 [[wiki/modules/xxx]]
constraints:                     # 机器可判定约束 (供 zhifangsi check 静态拦截)
  - type: deny_import
    from: "src/ui/**"
    disallowed:
      - "src/db/**"
```

### ADR (架构决策记录专属字段)
```yaml
status: proposed | accepted | rejected | deprecated | superseded
deciders: []                     # 架构师 / 决策人
date: YYYY-MM-DD
superseded_by: ""                # 被取代的 ADR 引用
```

## 双向引用规范 (Cross-referencing Rules)

- 统一使用 `[[page-slug]]` 语法构建页面之间的拓扑关联。
- 所有工作流需链接至参与的 `[[module-slug]]`。
- 模块需标注塑造其演进的 `[[adr-slug]]` 与受控的 `[[invariant-slug]]`。
- 架构不变量在编译巡检不通过时，将在图谱中高亮弹劾对应模块。
