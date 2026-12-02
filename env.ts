import { defineEnv, string } from 'void/env'

export default defineEnv({
  AUTH_PASSWORD: string(),
  SESSION_SECRET: string(),
  /** Bearer key for PromptNest's admin MCP tools; absent means admin tools are disabled. */
  MCP_API_KEY: string().optional(),
})
