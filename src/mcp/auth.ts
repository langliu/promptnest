export type McpAuthResult = { ok: true; isAdmin: boolean } | { ok: false; response: Response }

const AUTH_HEADER = 'authorization'

function unauthorized(message: string): McpAuthResult {
  return {
    ok: false,
    response: Response.json(
      {
        jsonrpc: '2.0',
        error: { code: -32000, message },
        id: null,
      },
      {
        status: 401,
        headers: {
          'Content-Type': 'application/json',
          'WWW-Authenticate': 'Bearer realm="promptnest-mcp"',
        },
      },
    ),
  }
}

/** Constant-time comparison that tolerates different lengths without leaking timing. */
export function timingSafeEqualString(a: string, b: string): boolean {
  const encoder = new TextEncoder()
  const aBytes = encoder.encode(a)
  const bBytes = encoder.encode(b)
  const length = Math.max(aBytes.length, bBytes.length)
  let diff = aBytes.length ^ bBytes.length
  for (let index = 0; index < length; index++) {
    diff |= (aBytes[index] ?? 0) ^ (bBytes[index] ?? 0)
  }
  return diff === 0
}

/**
 * Resolve the caller identity for an MCP request.
 *
 * - No `Authorization` header → anonymous caller; only public tools are available.
 * - `Authorization: Bearer <MCP_API_KEY>` → admin caller; every tool is available.
 * - Any other `Authorization` value → 401, so a mistyped key never silently
 *   downgrades to anonymous.
 */
export async function resolveMcpAuth(
  request: Request,
  env: { MCP_API_KEY?: string },
): Promise<McpAuthResult> {
  const header = request.headers.get(AUTH_HEADER)
  if (header === null || header.trim() === '') {
    return { ok: true, isAdmin: false }
  }

  const match = /^Bearer\s+(.+)$/i.exec(header)
  const token = match?.[1]?.trim()
  if (!token) {
    return unauthorized('Malformed Authorization header; expected `Bearer <API key>`')
  }

  const expected = env.MCP_API_KEY
  if (!expected) {
    return unauthorized('MCP_API_KEY is not configured on the server')
  }

  if (!timingSafeEqualString(token, expected)) {
    return unauthorized('Invalid API key')
  }

  return { ok: true, isAdmin: true }
}
