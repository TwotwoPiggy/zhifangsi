import * as fs from 'fs'
import * as path from 'path'
import type { LLMWikiBridge } from '../bridge/client.js'
import {
  buildWorkspaceGraph,
  formatZhifangsiMap,
  searchLocalWorkspace,
  generateNeighborhoodSkeleton,
  analyzeChangeImpact,
  isNonProdNoisePath,
} from './helpers.js'
import {
  loadInvariantsFromWorkspace,
  checkInvariants,
  formatInvariantReport,
} from '../invariants/checker.js'
import { extractFrontmatter } from '../invariants/parser.js'
import { generateCodebaseSkeleton } from '../ast/skeletonizer.js'
import { bootstrapWikiModules } from '../init/scaffold.js'
import { onboardWikiWorkspace, formatOnboardReport } from './onboard.js'
import { resolveStoragePaths, loadGlobalConfig } from '../config/storage.js'
import {
  searchRepoRegistry,
  formatRepoRegistryReport,
  upsertRepoRegistry,
} from '../config/registry.js'

export interface ToolExecutionContext {
  bridge: LLMWikiBridge
  resolveTargetDir: (explicitTargetDir?: unknown) => Promise<string>
}

export async function executeZhifangsiTool(
  name: string,
  args: Record<string, any>,
  ctx: ToolExecutionContext
): Promise<any> {
  const skipWorkspaceResolve = name === 'zhifangsi_repos'
  const targetDir = skipWorkspaceResolve ? process.cwd() : await ctx.resolveTargetDir(args.target_dir)
  const wikiDirArg = args.wiki_dir ? String(args.wiki_dir) : undefined
  const storage = resolveStoragePaths(targetDir, { wikiDir: wikiDirArg })

  switch (name) {
    case 'zhifangsi_map': {
      const scope = typeof args.scope === 'string' && args.scope.trim() ? args.scope.trim() : undefined
      const includeTests = Boolean(args.include_tests)
      const includeBridge = Boolean(args.include_bridge)
      const bridgeOnline = await ctx.bridge.isAvailable()
      const bridgeProjects = includeBridge && bridgeOnline ? await ctx.bridge.listProjects() : []

      const graph = buildWorkspaceGraph(targetDir, { scope })
      const analysis = graph.analyze()
      let text = formatZhifangsiMap(targetDir, graph, bridgeOnline, {
        wikiDir: storage.wikiDir,
        scope,
        includeTests,
      })

      if (includeBridge) {
        const bridgeSection = bridgeOnline
          ? [
              '\n## LLM Wiki 桌面桥接详情 (127.0.0.1:19828)',
              `- 已挂载项目数: ${bridgeProjects.length}`,
              ...bridgeProjects.map((p) => `- [${p.name}] \`${p.path}\``),
            ].join('\n')
          : '\n## LLM Wiki 桌面桥接详情\n- 状态: 离线（当前以纯本地独立模式运行）'
        text += bridgeSection
      }

      if (fs.existsSync(storage.wikiDir)) {
        upsertRepoRegistry(storage)
      }
      const outputFile = args.output_file ? path.resolve(targetDir, String(args.output_file)) : null
      if (outputFile) {
        fs.writeFileSync(outputFile, text, 'utf-8')
      }
      const visibleHubs = includeTests
        ? analysis.hubs
        : analysis.hubs.filter((h) => !isNonProdNoisePath(h.filePath))
      const reportHubs = (visibleHubs.length > 0 ? visibleHubs : analysis.hubs).slice(0, 12)
      return {
        content: [
          { type: 'text', text },
          ...(outputFile ? [{ type: 'text', text: `✔ 战略舆图已持久化写入: \`${outputFile}\`` }] : []),
        ],
        structuredContent: {
          repoRoot: storage.repoRoot,
          canonicalRepoRoot: storage.canonicalRepoRoot,
          wikiDir: storage.wikiDir,
          storageMode: storage.mode,
          ...(scope ? { scope } : {}),
          includeTests,
          bridgeOnline,
          ...(includeBridge ? { bridgeProjects } : {}),
          nodeCount: analysis.nodeCount,
          edgeCount: analysis.edgeCount,
          hubs: reportHubs,
          circularDependencies: analysis.circularDependencies,
          ...(outputFile ? { outputFile } : {}),
        },
      }
    }

    case 'zhifangsi_module_info': {
      if (typeof args.workflow_name === 'string' && args.workflow_name.trim()) {
        const workflowName = args.workflow_name.trim()
        const flowPath = path.join(storage.wikiDir, 'workflows', `${workflowName}.md`)
        const content = fs.existsSync(flowPath)
          ? fs.readFileSync(flowPath, 'utf-8')
          : `未找到业务流档案: ${flowPath}`
        return {
          content: [{ type: 'text', text: content }],
          structuredContent: { workflowName, flowPath, found: fs.existsSync(flowPath) },
        }
      }

      const moduleName = typeof args.module_name === 'string' ? args.module_name.trim() : ''
      if (!moduleName) {
        return {
          isError: true,
          content: [{ type: 'text', text: '请提供 `module_name` 或 `workflow_name` 参数。' }],
          structuredContent: { error: 'missing_module_or_workflow' },
        }
      }

      const wikiPath = path.join(storage.wikiDir, 'modules', `${moduleName}.md`)
      let wikiContent = ''
      const explicitPaths: string[] = []

      if (fs.existsSync(wikiPath)) {
        wikiContent = fs.readFileSync(wikiPath, 'utf-8')
        const { data } = extractFrontmatter(wikiContent)
        if (typeof data.path === 'string' && data.path) explicitPaths.push(data.path)
        if (Array.isArray(data.entrypoints)) {
          explicitPaths.push(...data.entrypoints.map(String))
        }
      }

      const graph = buildWorkspaceGraph(targetDir)
      const moduleFiles = graph.resolveModuleFiles(moduleName, explicitPaths)
      const dependencies = graph.getModuleDependencies(moduleFiles)
      const dependents = graph.getModuleDependents(moduleFiles)
      const deepDependents = graph.getModuleDeepDependents(moduleFiles)

      const exportedSymbols: string[] = []
      for (const mf of moduleFiles) {
        const info = graph.getFileInfo(mf)
        info?.exports.forEach((e) => {
          exportedSymbols.push(`- \`${e.signature}\` (\`${mf}:${e.line}\`)`)
        })
      }

      const text = [
        `# 模块详细档案: ${moduleName}`,
        wikiContent ? `\n## 架构文档 (${wikiPath})\n${wikiContent}` : '*暂无专门的 wiki 架构文档*',
        `\n## AST 实测拓扑与导出契约`,
        `- 匹配源码文件 (${moduleFiles.length}): ${moduleFiles.length > 0 ? moduleFiles.map((f) => `\`${f}\``).join(', ') : '未匹配到源码文件'}`,
        `- 直接下游依赖 (${dependencies.length}): ${dependencies.length > 0 ? dependencies.map((d) => `\`${d}\``).join(', ') : '无'}`,
        `- 直接依赖方 (${dependents.length}): ${dependents.length > 0 ? dependents.map((d) => `\`${d}\``).join(', ') : '无'}`,
        `- 深度影响闭包 (${deepDependents.length}): ${deepDependents.length > 0 ? deepDependents.map((d) => `\`${d}\``).join(', ') : '无'}`,
        ...(exportedSymbols.length > 0
          ? [`\n## 公共导出符号 (${exportedSymbols.length})`, ...exportedSymbols.slice(0, 30)]
          : []),
      ].join('\n')

      return {
        content: [{ type: 'text', text }],
        structuredContent: {
          moduleName,
          wikiPath,
          hasWiki: Boolean(wikiContent),
          moduleFiles,
          dependencies,
          dependents,
          deepDependents,
          exportedSymbolsCount: exportedSymbols.length,
        },
      }
    }

    case 'zhifangsi_search': {
      const query = String(args.query)
      const bridgeOnline = await ctx.bridge.isAvailable()
      if (bridgeOnline) {
        const project =
          (await ctx.bridge.findProjectByPath(targetDir)) ||
          (storage.storageRoot !== storage.repoRoot
            ? await ctx.bridge.findProjectByPath(storage.storageRoot)
            : null)
        if (project) {
          const results = await ctx.bridge.search(project.id, query)
          if (results && results.hits?.length > 0) {
            const text = [
              `# 职方司检索结果 (来源: LLM Wiki LanceDB 混合检索)`,
              ...results.hits.map(
                (h) => `- **${h.title}** (\`${h.path}\`) [评分: ${h.vectorScore ?? 'N/A'}]\n  ${h.snippet || ''}`
              ),
            ].join('\n')
            return { content: [{ type: 'text', text }] }
          }
        }
      }

      const scope = typeof args.scope === 'string' && args.scope.trim() ? args.scope.trim() : undefined
      const includeTests = Boolean(args.include_tests)
      const graph = buildWorkspaceGraph(targetDir, { scope })
      const localHits = searchLocalWorkspace(targetDir, query, graph, {
        wikiDir: storage.wikiDir,
        scope,
        includeTests,
      })
      if (localHits.length > 0) {
        const text = [
          `# 职方司检索结果 (来源: 本地 Wiki + AST 符号混合检索 | 知识库: ${storage.wikiDir})`,
          ...localHits.map((h) => `- **${h.title}** (\`${h.path}\`) [相关度: ${h.score}]\n  ${h.snippet}`),
        ].join('\n')
        return { content: [{ type: 'text', text }] }
      }

      return {
        content: [
          {
            type: 'text',
            text: `未在本地或 LLM Wiki 中检索到与 "${query}" 匹配的架构条目或导出符号。`,
          },
        ],
      }
    }

    case 'zhifangsi_check_invariants': {
      const graph = buildWorkspaceGraph(targetDir)
      const invariants = loadInvariantsFromWorkspace(targetDir, { wikiDir: storage.wikiDir })
      const report = checkInvariants(invariants, graph, {
        rootDir: targetDir,
        wikiDir: storage.wikiDir,
      })
      const analysis = graph.analyze()
      const text = formatInvariantReport(report, { colored: false })
      const structured = {
        passed: report.passed,
        repoRoot: storage.repoRoot,
        canonicalRepoRoot: storage.canonicalRepoRoot,
        wikiDir: storage.wikiDir,
        storageMode: storage.mode,
        totalInvariants: report.totalInvariants,
        totalFilesChecked: report.totalFilesChecked,
        totalViolations: report.totalViolations,
        summary: report.summary,
        violations: report.violations,
        draftViolations: report.draftViolations,
        driftWarnings: report.driftWarnings,
        circularDependencies: analysis.circularDependencies,
      }
      return {
        content: [
          { type: 'text', text },
          { type: 'text', text: JSON.stringify(structured, null, 2) },
        ],
        structuredContent: structured,
      }
    }

    case 'zhifangsi_skeleton': {
      const target = args.target ? String(args.target) : ''
      const hops = typeof args.hops === 'number' ? args.hops : 1
      if (target) {
        const graph = buildWorkspaceGraph(targetDir)
        const text = generateNeighborhoodSkeleton(targetDir, target, graph, hops, {
          wikiDir: storage.wikiDir,
        })
        return { content: [{ type: 'text', text }] }
      }
      const res = generateCodebaseSkeleton(targetDir)
      return { content: [{ type: 'text', text: res.markdown }] }
    }

    case 'zhifangsi_impact': {
      const files = Array.isArray(args.files) ? args.files.map(String) : [String(args.files || '')]
      const graph = buildWorkspaceGraph(targetDir)
      const result = analyzeChangeImpact(targetDir, files, graph, { wikiDir: storage.wikiDir })
      const structured = {
        targetFiles: result.targetFiles,
        directCallers: result.directCallers,
        deepAffectedFiles: result.deepAffectedFiles,
        affectedModules: result.affectedModules,
        affectedWorkflows: result.affectedWorkflows,
        touchedTopHubs: result.touchedTopHubs,
      }
      return {
        content: [
          { type: 'text', text: result.markdown },
          { type: 'text', text: JSON.stringify(result, null, 2) },
        ],
        structuredContent: structured,
      }
    }

    case 'zhifangsi_init': {
      if (Boolean(args.bootstrap_only)) {
        const force = Boolean(args.force)
        const graph = buildWorkspaceGraph(targetDir)
        const res = bootstrapWikiModules(targetDir, graph, { force, wikiDir: wikiDirArg })
        const text = [
          `# 职方司冷启动模块聚类建档完成`,
          `- 知识库位置: \`${res.wikiDir}\` (${res.storageMode})`,
          `- 新生成模块档案 (${res.modulesCreated.length}): ${res.modulesCreated.length > 0 ? res.modulesCreated.map((m) => `\`${m}\``).join(', ') : '无'}`,
          `- 已存在并跳过 (${res.modulesSkipped.length}): ${res.modulesSkipped.length > 0 ? res.modulesSkipped.map((m) => `\`${m}\``).join(', ') : '无'}`,
        ].join('\n')
        return {
          content: [{ type: 'text', text }],
          structuredContent: {
            bootstrapOnly: true,
            wikiDir: res.wikiDir,
            storageMode: res.storageMode,
            modulesCreated: res.modulesCreated,
            modulesSkipped: res.modulesSkipped,
          },
        }
      }

      const storageModeArg =
        args.storage_mode === 'local' || args.storage_mode === 'centralized'
          ? args.storage_mode
          : undefined
      const vaultDirArg = args.vault_dir ? String(args.vault_dir) : undefined
      const result = await onboardWikiWorkspace(
        {
          targetDir,
          wikiDir: wikiDirArg,
          storageMode: storageModeArg,
          vaultDir: vaultDirArg,
          force: Boolean(args.force),
          bootstrap: args.bootstrap !== false,
          prepSources: args.prep_sources !== false,
          generateMap: args.generate_map !== false,
          autoSync: args.auto_sync !== false,
        },
        ctx.bridge
      )
      const text = formatOnboardReport(result)
      const structured = {
        projectName: result.projectName,
        repoRoot: result.repoRoot,
        storageRoot: result.storageRoot,
        wikiDir: result.wikiDir,
        storageMode: result.storageMode,
        createdFiles: result.init.createdFiles,
        skippedFiles: result.init.skippedFiles,
        modulesCreated: result.bootstrap?.modulesCreated || [],
        codebaseMapPath: result.codebaseMapPath,
        codebaseMapGenerated: result.codebaseMapGenerated,
        prepSources: result.prepSources
          ? {
              outputDir: result.prepSources.outputDir,
              filesProcessed: result.prepSources.filesProcessed,
              subsystemCount: result.prepSources.subsystemFiles.length,
              tokenSavingsPct: result.prepSources.tokenSavingsPct,
              copiedCodebaseMap: result.prepSources.copiedCodebaseMap,
            }
          : undefined,
        bridgeState: result.bridgeState,
        pagesSynced: result.sync?.pagesSynced || [],
        sourcesRescanned: result.sourcesRescanned,
      }
      return {
        content: [
          { type: 'text', text },
          { type: 'text', text: JSON.stringify(structured, null, 2) },
        ],
        structuredContent: structured,
      }
    }

    case 'zhifangsi_repos': {
      const query = args.query ? String(args.query) : undefined
      const vaultDir = args.vault_dir ? String(args.vault_dir) : undefined
      const globalCfg = loadGlobalConfig()
      const effectiveVault = vaultDir || process.env.ZHIFANGSI_VAULT_DIR || globalCfg.vaultDir
      const entries = searchRepoRegistry(query, vaultDir)
      const text = formatRepoRegistryReport(entries, {
        query,
        vaultDir: effectiveVault,
        storageMode: globalCfg.storageMode,
      })
      const structured = {
        storageMode: globalCfg.storageMode,
        vaultDir: effectiveVault,
        totalMatches: entries.length,
        repos: entries,
      }
      return {
        content: [
          { type: 'text', text },
          { type: 'text', text: JSON.stringify(structured, null, 2) },
        ],
        structuredContent: structured,
      }
    }

    default:
      return {
        isError: true,
        content: [{ type: 'text', text: `未知工具指令: ${name}` }],
        structuredContent: { error: 'unknown_tool', tool: name },
      }
  }
}
