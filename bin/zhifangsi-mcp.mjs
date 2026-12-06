#!/usr/bin/env node

import { runZhifangsiMcpServer, parseMcpRoleFromArgv } from '../dist/mcp/server.js'

const role = parseMcpRoleFromArgv(process.argv.slice(2))
runZhifangsiMcpServer({ role }).catch((err) => {
  console.error('[职方司 MCP 错误]', err)
  process.exit(1)
})
