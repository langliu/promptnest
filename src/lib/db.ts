import { db, type DrizzleD1Database } from 'void/db'

export async function getDb(): Promise<DrizzleD1Database | null> {
  const { env } = await import('cloudflare:workers')
  if (!env.DB) return null

  // void/db 自带 D1 Sessions（读己之写一致性）
  return db
}

export function formatDbError(error: unknown): string {
  if (!(error instanceof Error)) return '保存失败，请重试'

  const cause = error.cause
  if (cause instanceof Error && cause.message) {
    if (cause.message.includes('no such table')) {
      return '数据库未初始化，请运行 pnpm db:reset:local 后重启开发服务器'
    }
    if (cause.message.includes('SQLITE_BUSY')) {
      return '数据库繁忙，请稍后重试'
    }
    return cause.message
  }

  if (error.message.includes('Failed query')) {
    return '数据库写入失败，请确认已运行 pnpm db:reset:local'
  }

  return error.message || '保存失败，请重试'
}
