# Subsystem Architecture: src

Contains 1 modules from directory `src`.

**Metrics:** 1 modules, 15 raw lines → 14 skeleton lines (7% token reduction).

## Modules & Components

### `src/index.ts`
*Language: typescript | Lines: 14 (original: 15)*

```typescript
export * from './config/storage.js'
export * from './ast/types.js'
export * from './ast/parser.js'
export * from './ast/dependency-graph.js'
export * from './ast/skeletonizer.js'
export * from './invariants/types.js'
export * from './invariants/parser.js'
export * from './invariants/checker.js'
export * from './bridge/client.js'
export * from './bridge/sync.js'
export * from './mcp/helpers.js'
export * from './mcp/onboard.js'
export * from './mcp/server.js'
export * from './init/scaffold.js'
```
