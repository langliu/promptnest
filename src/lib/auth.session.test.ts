import { describe, expect, it } from 'vitest'

import { createSessionToken, verifySessionToken } from './auth.session'

describe('session tokens', () => {
  it('accepts only an untampered token signed with the same secret', async () => {
    const secret = 'test-session-secret'
    const token = await createSessionToken(secret)
    const tamperedToken = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`

    await expect(verifySessionToken(secret, token)).resolves.toBe(true)
    await expect(verifySessionToken('different-secret', token)).resolves.toBe(false)
    await expect(verifySessionToken(secret, tamperedToken)).resolves.toBe(false)
  })
})
