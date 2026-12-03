import { createServerFn } from '@tanstack/react-start'
import { asc, count, desc, eq } from 'void/db'
import { z } from 'zod'

import { authMiddleware } from '@/lib/auth.middleware'
import { formatDbError, getDb } from '@/lib/db'
import { modelIdSchema, modelInputSchema, type ModelItem } from '@/lib/models'
import { logError } from '@/lib/utils'

import { models, prompts } from '../../db/schema'
export const listModelsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ModelItem[]> => {
    try {
      const db = await getDb()
      if (!db) return []

      return await db.select().from(models).orderBy(asc(models.sort_order), desc(models.created_at))
    } catch (error) {
      logError('Failed to list models', error)
      throw new Error(formatDbError(error))
    }
  },
)

export const createModelFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((input: unknown) => modelInputSchema.parse(input))
  .handler(async ({ data }): Promise<ModelItem> => {
    try {
      const db = await getDb()
      if (!db) throw new Error('数据库未初始化，请运行 pnpm db:reset:local')

      const [existing] = await db
        .select({ id: models.id })
        .from(models)
        .where(eq(models.id, data.id))
        .limit(1)
      if (existing) throw new Error('模型 ID 已存在')

      const now = new Date()
      const [created] = await db
        .insert(models)
        .values({
          id: data.id,
          label: data.label,
          vendor: data.vendor ?? null,
          sort_order: data.sort_order,
          created_at: now,
          updated_at: now,
        })
        .returning()

      if (!created) throw new Error('创建模型失败')
      return created
    } catch (error) {
      logError('Failed to create model', error, { id: data.id })
      throw new Error(formatDbError(error))
    }
  })

// id 是 prompts.model 引用的 slug，创建后不可改，只能改展示信息
export const updateModelFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((input: unknown) => modelInputSchema.parse(input))
  .handler(async ({ data }): Promise<ModelItem> => {
    try {
      const db = await getDb()
      if (!db) throw new Error('数据库未初始化，请运行 pnpm db:reset:local')

      const [updated] = await db
        .update(models)
        .set({
          label: data.label,
          vendor: data.vendor ?? null,
          sort_order: data.sort_order,
          updated_at: new Date(),
        })
        .where(eq(models.id, data.id))
        .returning()

      if (!updated) throw new Error('模型不存在')
      return updated
    } catch (error) {
      logError('Failed to update model', error, { id: data.id })
      throw new Error(formatDbError(error))
    }
  })

export const deleteModelFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((input: unknown) => z.object({ id: modelIdSchema }).parse(input))
  .handler(async ({ data }): Promise<{ success: true }> => {
    try {
      const db = await getDb()
      if (!db) throw new Error('数据库未初始化，请运行 pnpm db:reset:local')

      // prompts.model 无外键，删除被引用的模型会留下悬空值，先阻止
      const [usage] = await db
        .select({ count: count() })
        .from(prompts)
        .where(eq(prompts.model, data.id))
      if (usage && usage.count > 0) {
        throw new Error(`该模型正被 ${usage.count} 条提示词使用，无法删除`)
      }

      const [deleted] = await db
        .delete(models)
        .where(eq(models.id, data.id))
        .returning({ id: models.id })

      if (!deleted) throw new Error('模型不存在')
      return { success: true }
    } catch (error) {
      logError('Failed to delete model', error, { id: data.id })
      throw new Error(formatDbError(error))
    }
  })
