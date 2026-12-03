import { and, count, desc, eq, inArray, isNull, like, ne, or, sql } from 'void/db'
import { z } from 'zod'

import { NO_CATEGORY_VALUE } from '@/lib/categories.functions'
import { getDb } from '@/lib/db'
import { getImageUrl, getThumbnailUrl } from '@/lib/images'
import { modelInputSchema, modelUpdateSchema } from '@/lib/models'
import { assertModelExists } from '@/lib/models.server'
import { formatPromptTags, parsePromptTags } from '@/lib/prompt-tags'
import { getR2Bucket } from '@/lib/r2'

import { categories, models, prompt_images, prompts } from '../../db/schema'

export const MCP_PAGE_SIZE = 20

export const mcpCategorySchema = z.union([
  z.literal(NO_CATEGORY_VALUE),
  z.coerce.number().int().positive(),
])

export const mcpPromptSearchSchema = z.object({
  keyword: z.string().optional(),
  model: z.string().optional(),
  category: mcpCategorySchema.optional(),
  status: z.enum(['published', 'draft']).optional(),
  starred: z.literal(true).optional(),
  sort: z.enum(['newest', 'popular', 'starred']).optional(),
  page: z.coerce.number().int().min(1).default(1),
})

export type McpPromptSearch = z.infer<typeof mcpPromptSearchSchema>

export type McpPromptSummary = {
  id: number
  title: string
  prompt: string
  negative_prompt: string | null
  model: string
  tags: string[]
  category: { id: number; name: string } | null
  starred: boolean
  copy_count: number
  draft: boolean
  imageCount: number
  createdAt: string
  updatedAt: string
}

export type McpPromptDetail = McpPromptSummary & {
  images: { id: number; url: string; thumbnailUrl: string; sortOrder: number }[]
  referenceImages: { id: number; url: string; thumbnailUrl: string; sortOrder: number }[]
  parameters: string | null
}

async function loadImages(promptIds: number[]) {
  const db = await getDb()
  if (!db || promptIds.length === 0)
    return new Map<number, { id: number; url: string; thumbnailUrl: string; sortOrder: number }[]>()

  const rows = await db
    .select()
    .from(prompt_images)
    .where(and(inArray(prompt_images.prompt_id, promptIds), ne(prompt_images.kind, 'reference')))
    .orderBy(prompt_images.sort_order)

  const map = new Map<
    number,
    { id: number; url: string; thumbnailUrl: string; sortOrder: number }[]
  >()
  for (const row of rows) {
    const list = map.get(row.prompt_id) ?? []
    list.push({
      id: row.id,
      url: getImageUrl(row.r2_key),
      thumbnailUrl: getThumbnailUrl(row.r2_key, row.thumbnail_r2_key),
      sortOrder: row.sort_order ?? 0,
    })
    map.set(row.prompt_id, list)
  }
  return map
}

async function loadCategoryNames(ids: number[]) {
  const db = await getDb()
  if (!db || ids.length === 0) return new Map<number, string>()

  const rows = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(inArray(categories.id, ids))

  return new Map(rows.map((row) => [row.id, row.name]))
}

type PromptRow = typeof prompts.$inferSelect

function toSummary(
  row: PromptRow,
  images: Map<number, { id: number; url: string; thumbnailUrl: string; sortOrder: number }[]>,
  categoryNames: Map<number, string>,
): McpPromptSummary {
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    negative_prompt: row.negative_prompt,
    model: row.model,
    tags: parsePromptTags(row.tags),
    category:
      row.category_id !== null
        ? { id: row.category_id, name: categoryNames.get(row.category_id) ?? '' }
        : null,
    starred: row.starred,
    copy_count: row.copy_count,
    draft: row.draft,
    imageCount: images.get(row.id)?.length ?? 0,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

export type McpPromptListResult = {
  items: McpPromptSummary[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
    hasPrev: boolean
    hasNext: boolean
  }
}

export async function searchPrompts(
  input: unknown,
  options: { includeDrafts: boolean },
): Promise<McpPromptListResult> {
  const data = mcpPromptSearchSchema.parse(input ?? {})
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const filters = []
  if (!options.includeDrafts) filters.push(eq(prompts.draft, false))
  if (data.status) filters.push(eq(prompts.draft, data.status === 'draft'))

  const keyword = data.keyword?.trim()
  if (keyword) {
    const pattern = `%${keyword}%`
    filters.push(
      or(like(prompts.title, pattern), like(prompts.prompt, pattern), like(prompts.tags, pattern))!,
    )
  }
  if (data.model) filters.push(eq(prompts.model, data.model))
  if (data.starred) filters.push(eq(prompts.starred, true))
  if (data.category === NO_CATEGORY_VALUE) filters.push(isNull(prompts.category_id))
  else if (data.category !== undefined) filters.push(eq(prompts.category_id, data.category))

  const where = filters.length > 0 ? and(...filters) : undefined

  const orderBy =
    data.sort === 'popular'
      ? [desc(prompts.copy_count), desc(prompts.created_at)]
      : data.sort === 'starred'
        ? [desc(prompts.starred), desc(prompts.created_at)]
        : [desc(prompts.created_at)]

  const [{ total = 0 } = { total: 0 }] = await db
    .select({ total: count() })
    .from(prompts)
    .where(where)
  const totalPages = Math.max(1, Math.ceil(total / MCP_PAGE_SIZE))
  const page = Math.min(data.page, totalPages)

  const rows = await db
    .select()
    .from(prompts)
    .where(where)
    .orderBy(...orderBy)
    .limit(MCP_PAGE_SIZE)
    .offset((page - 1) * MCP_PAGE_SIZE)

  const [images, categoryNames] = await Promise.all([
    loadImages(rows.map((row) => row.id)),
    loadCategoryNames(rows.map((row) => row.category_id).filter((id): id is number => id !== null)),
  ])

  return {
    items: rows.map((row) => toSummary(row, images, categoryNames)),
    pagination: {
      page,
      pageSize: MCP_PAGE_SIZE,
      total,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages,
    },
  }
}

export async function getPromptById(id: number, options: { includeDrafts: boolean }) {
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const filters = [eq(prompts.id, id)]
  if (!options.includeDrafts) filters.push(eq(prompts.draft, false))
  const [row] = await db
    .select()
    .from(prompts)
    .where(and(...filters))
    .limit(1)
  if (!row) return null

  const [images, categoryNames] = await Promise.all([
    loadImages([row.id]),
    loadCategoryNames(row.category_id !== null ? [row.category_id] : []),
  ])
  const referenceRows = await (async () => {
    const db = await getDb()
    if (!db) return []
    return db
      .select()
      .from(prompt_images)
      .where(and(eq(prompt_images.prompt_id, row.id), eq(prompt_images.kind, 'reference')))
      .orderBy(prompt_images.sort_order)
  })()

  return {
    ...toSummary(row, images, categoryNames),
    images: images.get(row.id) ?? [],
    referenceImages: referenceRows.map((row) => ({
      id: row.id,
      url: getImageUrl(row.r2_key),
      thumbnailUrl: getThumbnailUrl(row.r2_key, row.thumbnail_r2_key),
      sortOrder: row.sort_order ?? 0,
    })),
    parameters: row.parameters,
  } satisfies McpPromptDetail
}

export type McpCategory = {
  id: number
  name: string
  description: string | null
  sortOrder: number
  promptCount: number
}

export async function listCategories(): Promise<McpCategory[]> {
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
      sort_order: categories.sort_order,
      promptCount: count(prompts.id),
    })
    .from(categories)
    .leftJoin(prompts, eq(prompts.category_id, categories.id))
    .groupBy(categories.id)
    .orderBy(categories.sort_order, categories.id)

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    sortOrder: row.sort_order,
    promptCount: row.promptCount,
  }))
}

export type McpPromptInput = {
  title: string
  prompt: string
  negativePrompt?: string | null
  model: string
  tags?: string[] | null
  categoryId?: number | null
}

export const mcpPromptInputSchema = z.object({
  title: z.string().trim().min(1, '标题不能为空').max(200, '标题不能超过 200 个字符'),
  prompt: z.string().trim().min(1, '正向 Prompt 不能为空'),
  negativePrompt: z.string().trim().max(2000, '负向 Prompt 不能超过 2000 个字符').optional(),
  model: z.string().trim().min(1, '请选择模型').max(50, '模型 ID 不能超过 50 个字符'),
  tags: z.array(z.string().trim().min(1)).max(20, '最多 20 个标签').optional(),
  categoryId: z.number().int().positive().nullable().optional(),
})

async function resolveCategoryId(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  categoryId: number | null | undefined,
) {
  if (categoryId === null || categoryId === undefined) return null
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1)
  if (!category) throw new Error('所选分类不存在')
  return categoryId
}

export async function createPrompt(input: unknown): Promise<{ id: number }> {
  const data = mcpPromptInputSchema.parse(input)
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const category_id = await resolveCategoryId(db, data.categoryId)
  await assertModelExists(db, data.model)
  const now = new Date()
  const [created] = await db
    .insert(prompts)
    .values({
      title: data.title,
      prompt: data.prompt,
      negative_prompt: data.negativePrompt?.trim() || null,
      model: data.model,
      tags: formatPromptTags(data.tags?.join(', ') ?? null),
      category_id,
      draft: true,
      created_at: now,
      updated_at: now,
    })
    .returning({ id: prompts.id })

  if (!created) throw new Error('保存失败')
  return created
}

export const mcpPromptUpdateSchema = mcpPromptInputSchema.partial().extend({
  id: z.number().int().positive(),
  starred: z.boolean().optional(),
  draft: z.boolean().optional(),
})

export type McpPromptUpdate = z.infer<typeof mcpPromptUpdateSchema>

export async function updatePrompt(input: unknown): Promise<{ id: number }> {
  const data = mcpPromptUpdateSchema.parse(input)
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const { id, ...fields } = data
  const patch: Partial<typeof prompts.$inferInsert> = {}
  if (fields.title !== undefined) patch.title = fields.title
  if (fields.prompt !== undefined) patch.prompt = fields.prompt
  if (fields.negativePrompt !== undefined)
    patch.negative_prompt = fields.negativePrompt?.trim() || null
  if (fields.model !== undefined) {
    await assertModelExists(db, fields.model)
    patch.model = fields.model
  }
  if (fields.tags !== undefined) patch.tags = formatPromptTags(fields.tags?.join(', ') ?? null)
  if (fields.categoryId !== undefined)
    patch.category_id = await resolveCategoryId(db, fields.categoryId)
  if (fields.starred !== undefined) patch.starred = fields.starred
  if (fields.draft !== undefined) patch.draft = fields.draft

  const hasChanges = Object.keys(patch).length > 0
  if (!hasChanges) {
    const [existing] = await db
      .select({ id: prompts.id })
      .from(prompts)
      .where(eq(prompts.id, id))
      .limit(1)
    if (!existing) throw new Error('Prompt 不存在')
    return existing
  }

  patch.updated_at = new Date()
  const [updated] = await db
    .update(prompts)
    .set(patch)
    .where(eq(prompts.id, id))
    .returning({ id: prompts.id })

  if (!updated) throw new Error('Prompt 不存在')
  return updated
}

/** Deletes a prompt together with its R2 images; the DB row is removed last. */
export async function deletePrompt(id: number): Promise<{ id: number }> {
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const images = await db
    .select({ r2_key: prompt_images.r2_key, thumbnail_r2_key: prompt_images.thumbnail_r2_key })
    .from(prompt_images)
    .where(eq(prompt_images.prompt_id, id))
  const [existing] = await db
    .select({ id: prompts.id })
    .from(prompts)
    .where(eq(prompts.id, id))
    .limit(1)
  if (!existing) throw new Error('Prompt 不存在')

  const bucket = await getR2Bucket()
  if (bucket) {
    const keys = images
      .flatMap((image) => [image.r2_key, image.thumbnail_r2_key])
      .filter((key): key is string => Boolean(key))
    if (keys.length > 0) await bucket.delete(keys).catch(() => undefined)
  }

  await db.delete(prompts).where(eq(prompts.id, id))
  return { id }
}

export const mcpCategoryInputSchema = z.object({
  name: z.string().trim().min(1, '分类名称不能为空').max(50, '分类名称不能超过 50 个字符'),
  description: z.string().trim().max(200, '描述不能超过 200 个字符').optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
})

export const mcpCategoryIdSchema = z.object({ id: z.number().int().positive() })

export async function createCategory(input: unknown): Promise<McpCategory> {
  const data = mcpCategoryInputSchema.parse(input)
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const now = new Date()
  const [created] = await db
    .insert(categories)
    .values({
      name: data.name,
      description: data.description?.trim() || null,
      sort_order: data.sortOrder ?? 0,
      created_at: now,
      updated_at: now,
    })
    .returning()

  if (!created) throw new Error('创建分类失败')
  return {
    id: created.id,
    name: created.name,
    description: created.description,
    sortOrder: created.sort_order,
    promptCount: 0,
  }
}

export async function updateCategory(input: unknown): Promise<McpCategory> {
  const data = mcpCategoryInputSchema
    .partial()
    .extend({ id: z.number().int().positive() })
    .parse(input)
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const { id, ...fields } = data
  const patch: Partial<typeof categories.$inferInsert> = {}
  if (fields.name !== undefined) patch.name = fields.name
  if (fields.description !== undefined) patch.description = fields.description?.trim() || null
  if (fields.sortOrder !== undefined) patch.sort_order = fields.sortOrder

  const [updated] = await db
    .update(categories)
    .set({ ...patch, updated_at: new Date() })
    .where(eq(categories.id, id))
    .returning()

  if (!updated) throw new Error('分类不存在')
  return {
    id: updated.id,
    name: updated.name,
    description: updated.description,
    sortOrder: updated.sort_order,
    promptCount: await getCategoryPromptCount(updated.id),
  }
}

export async function deleteCategory(id: number): Promise<{ id: number }> {
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const [deleted] = await db
    .delete(categories)
    .where(eq(categories.id, id))
    .returning({ id: categories.id })
  if (!deleted) throw new Error('分类不存在')
  return deleted
}

export async function recordPromptCopy(id: number): Promise<{ id: number; copyCount: number }> {
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const [row] = await db
    .update(prompts)
    .set({
      copy_count: sql`${prompts.copy_count} + 1`,
      last_copied_at: sql`CURRENT_TIMESTAMP`,
    })
    .where(and(eq(prompts.id, id), eq(prompts.draft, false)))
    .returning({ id: prompts.id, copyCount: prompts.copy_count })

  if (!row) throw new Error('Prompt 不存在或尚未发布')
  return row
}

export async function getCategoryPromptCount(categoryId: number): Promise<number> {
  const db = await getDb()
  if (!db) return 0
  const [{ total = 0 } = { total: 0 }] = await db
    .select({ total: count() })
    .from(prompts)
    .where(eq(prompts.category_id, categoryId))
  return total
}

export type McpModel = { id: string; label: string; vendor: string | null; sortOrder: number }

function toMcpModel(row: {
  id: string
  label: string
  vendor: string | null
  sort_order: number
}): McpModel {
  return { id: row.id, label: row.label, vendor: row.vendor, sortOrder: row.sort_order }
}

export async function createModel(input: unknown): Promise<McpModel> {
  const data = modelInputSchema.parse(input)
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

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
  return toMcpModel(created)
}

export async function updateModel(input: unknown): Promise<McpModel> {
  const data = modelUpdateSchema.parse(input)
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  const { id, ...fields } = data
  const patch: Partial<typeof models.$inferInsert> = { updated_at: new Date() }
  if (fields.label !== undefined) patch.label = fields.label
  if (fields.vendor !== undefined) patch.vendor = fields.vendor ?? null
  if (fields.sort_order !== undefined) patch.sort_order = fields.sort_order

  const [updated] = await db.update(models).set(patch).where(eq(models.id, id)).returning()
  if (!updated) throw new Error('模型不存在')
  return toMcpModel(updated)
}

export async function deleteModel(id: string): Promise<{ id: string }> {
  const db = await getDb()
  if (!db) throw new Error('数据库不可用')

  // prompts.model 无外键，删除被引用的模型会留下悬空值，先阻止
  const [usage] = await db.select({ count: count() }).from(prompts).where(eq(prompts.model, id))
  if (usage && usage.count > 0) {
    throw new Error(`该模型正被 ${usage.count} 条提示词使用，无法删除`)
  }

  const [deleted] = await db.delete(models).where(eq(models.id, id)).returning({ id: models.id })
  if (!deleted) throw new Error('模型不存在')
  return deleted
}
