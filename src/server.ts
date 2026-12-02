import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
  type AuthInfo,
} from '@modelcontextprotocol/server'
import {
  createStartHandler,
  createServerEntry,
  defaultStreamHandler,
} from '@tanstack/react-start/server'

import { resolveMcpAuth } from '@/mcp/auth'
import { MCP_ENDPOINT_PATH } from '@/mcp/constants'
import { createPromptnestMcpServer } from '@/mcp/server'

/**
 * Custom TanStack Start server entry.
 *
 * It mounts the MCP server (Streamable HTTP) at `/mcp` in front of the
 * TanStack handler; every other request goes to the app unchanged.
 *
 * The MCP handler is created once and shared across requests; the factory
 * builds a fresh `McpServer` per request so nothing leaks between callers.
 */
const mcpHandler = createMcpHandler(() => createPromptnestMcpServer())

const start = createStartHandler(defaultStreamHandler)
const startEntry = createServerEntry({ fetch: start })

function requestHostname(request: Request): string | null {
  try {
    return new URL(request.url).hostname
  } catch {
    return null
  }
}

function allowedMcpHostnames(request: Request): string[] {
  const hostname = requestHostname(request)
  return hostname ? [...localhostAllowedHostnames(), hostname] : localhostAllowedHostnames()
}

function allowedMcpOrigins(request: Request): string[] {
  const hostname = requestHostname(request)
  return hostname ? [...localhostAllowedOrigins(), hostname] : localhostAllowedOrigins()
}

async function handleMcpRequest(request: Request, env: unknown): Promise<Response> {
  // DNS-rebinding protection (SDK helpers). The request's own hostname is
  // always allowed so the endpoint works on *.workers.dev and custom domains.
  const rejected =
    hostHeaderValidationResponse(request, allowedMcpHostnames(request)) ??
    originValidationResponse(request, allowedMcpOrigins(request))
  if (rejected) return rejected

  const bindings = (env ?? {}) as { MCP_API_KEY?: string }
  const auth = await resolveMcpAuth(request, bindings)
  if (!auth.ok) return auth.response

  const authInfo: AuthInfo | undefined = auth.isAdmin
    ? { token: bindings.MCP_API_KEY ?? '', clientId: 'admin', scopes: ['admin'] }
    : undefined

  return mcpHandler.fetch(request, { authInfo })
}

export default {
  ...startEntry,
  async fetch(request: Request, env: unknown, _ctx: ExecutionContext): Promise<Response> {
    if (new URL(request.url).pathname === MCP_ENDPOINT_PATH) {
      return handleMcpRequest(request, env)
    }
    return startEntry.fetch(request)
  },
}
