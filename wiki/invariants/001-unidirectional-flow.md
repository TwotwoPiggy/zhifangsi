---
type: invariant
title: 架构分层解耦与单向依赖守则
severity: error
status: active
rules:
  - "表现层或外层组件严禁直接绕过服务层穿透底层持久化/数据库"
  - "模块间只允许通过公开接口或依赖注入调用，禁止循环依赖"
affected_modules: []
constraints: []
created: 2026-11-23
updated: 2026-11-23
---

# 架构分层解耦与单向依赖守则

## 背景与意图
保证系统各模块边界清晰，防止因跨层杂乱调用导致的面条代码和高耦合。

## 判定规则
1. UI / 客户端代码仅依赖 Service / API 层提供的导出。
2. 当发现不合规依赖时，`zhifangsi check` 命令将直接阻断并提示违规文件位置。
