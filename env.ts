import { defineEnv, string } from 'void/env'

export default defineEnv({
  AUTH_PASSWORD: string(),
  SESSION_SECRET: string(),
})
