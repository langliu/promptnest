import { describe, expect, it } from 'vitest'

import { resolveMcpAuth, timingSafeEqualString } from './auth'

function requestWithAuth(header?: string): Request {
  return new Request('https://promptnest.example.com/mcp', {
    headers: header === undefined ? {} : { authorization: header },
  })
}

describe('timingSafeEqualString', () => {
  it('returns true only for identical strings', () => {
    expect(timingSafeEqualString('same', 'same')).toBe(true)
    expect(timingSafeEqualString('same', 'other')).toBe(false)
    expect(timingSafeEqualString('short', 'a-much-longer-value')).toBe(false)
    expect(timingSafeEqualString('', '')).toBe(true)
  })

  it('compares unicode by code point, not by length', () => {
    expect(timingSafeEqualString('密钥', '密钥')).toBe(true)
    expect(timingSafeEqualString('密钥', '密钥!')).toBe(false)
  })
})

describe('resolveMcpAuth', () => {
  const env = { MCP_API_KEY: 'server-key' }

  it('treats a request without Authorization as anonymous', async () => {
    await expect(resolveMcpAuth(requestWithAuth(), env)).resolves.toEqual({
      ok: true,
      isAdmin: false,
    })
    await expect(resolveMcpAuth(requestWithAuth('   '), env)).resolves.toEqual({
      ok: true,
      isAdmin: false,
    })
  })

  it('accepts the configured key with any Bearer casing', async () => {
    for (const header of ['Bearer server-key', 'bearer server-key', 'BEARER   server-key  ']) {
      await expect(resolveMcpAuth(requestWithAuth(header), env)).resolves.toEqual({
        ok: true,
        isAdmin: true,
      })
    }
  })

  it('rejects a wrong key with 401 and a Bearer challenge', async () => {
    const result = await resolveMcpAuth(requestWithAuth('Bearer wrong'), env)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.response.status).toBe(401)
    expect(result.response.headers.get('WWW-Authenticate')).toBe('Bearer realm="promptnest-mcp"')
    const body = (await result.response.json()) as { error: { message: string } }
    expect(body.error.message).toBe('Invalid API key')
  })

  it('rejects malformed Authorization headers instead of downgrading to anonymous', async () => {
    for (const header of ['Basic abc', 'Bearer', 'Bearer    ', 'server-key']) {
      const result = await resolveMcpAuth(requestWithAuth(header), env)
      expect(result.ok, header).toBe(false)
      if (!result.ok) expect(result.response.status, header).toBe(401)
    }
  })

  it('rejects every key when the server has no MCP_API_KEY', async () => {
    const result = await resolveMcpAuth(requestWithAuth('Bearer anything'), {})
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.response.status).toBe(401)
    const body = (await result.response.json()) as { error: { message: string } }
    expect(body.error.message).toBe('MCP_API_KEY is not configured on the server')
  })
})
