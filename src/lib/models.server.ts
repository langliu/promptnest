import { eq } from 'void/db'

import type { getDb } from '@/lib/db'

import { models } from '../../db/schema'

/** 创建/更新提示词时校验模型存在。仅供服务端代码引用（void/db 在客户端是空 stub）。 */
export async function assertModelExists(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  modelId: string,
) {
  const [model] = await db
    .select({ id: models.id })
    .from(models)
    .where(eq(models.id, modelId))
    .limit(1)

  if (!model) throw new Error('所选模型不存在')
}
