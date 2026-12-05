---
type: overview
title: zhifangsi 架构全景导图
tags: [architecture, codebase-map]
related: []
created: 2026-11-23
updated: 2026-11-23
---

# zhifangsi 架构全景导图

> 本文档由兵部职方司 (zhifangsi) 自动初始化维护，汇聚全库模块拓扑、关键路径与关防守则。

## 架构简述
<!-- 记录系统的总体逻辑分层与核心模块关联 -->

## 模块拓扑关系
```mermaid
flowchart TD
  App[应用入口] --> Core[核心业务模块]
  Core --> Storage[持久化 / 数据交互]
```

## 关防守则合规状态
运行 `zhifangsi check` 可对代码库进行静态合规巡检。
