import { sqliteTable, text, integer } from 'void/schema-d1'

export const models = sqliteTable('models', {
  id: text('id').primaryKey(), // slug，prompts.model 存的就是这个值
  label: text('label').notNull(),
  vendor: text('vendor'),
  sort_order: integer('sort_order').notNull().default(0),
  created_at: integer('created_at', { mode: 'timestamp' }).notNull(),
  updated_at: integer('updated_at', { mode: 'timestamp' }).notNull(),
})

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  sort_order: integer('sort_order').notNull().default(0),
  created_at: integer('created_at', { mode: 'timestamp' }).notNull(),
  updated_at: integer('updated_at', { mode: 'timestamp' }).notNull(),
})

export const prompts = sqliteTable('prompts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  negative_prompt: text('negative_prompt'),
  model: text('model').notNull(),
  parameters: text('parameters'), // JSON string
  tags: text('tags'), // comma separated
  category_id: integer('category_id').references(() => categories.id),
  starred: integer('starred', { mode: 'boolean' }).notNull().default(false),
  copy_count: integer('copy_count').notNull().default(0),
  last_copied_at: integer('last_copied_at', { mode: 'timestamp' }),
  draft: integer('draft', { mode: 'boolean' }).notNull().default(true),
  created_at: integer('created_at', { mode: 'timestamp' }).notNull(),
  updated_at: integer('updated_at', { mode: 'timestamp' }).notNull(),
})

export const PROMPT_IMAGE_KINDS = ['result', 'reference'] as const
export type PromptImageKind = (typeof PROMPT_IMAGE_KINDS)[number]

export const prompt_images = sqliteTable('prompt_images', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  prompt_id: integer('prompt_id').notNull(),
  /** `result` = 生成结果图，`reference` = 参考图；旧行默认为 result。 */
  kind: text('kind', { enum: PROMPT_IMAGE_KINDS }).notNull().default('result'),
  r2_key: text('r2_key').notNull(),
  thumbnail_r2_key: text('thumbnail_r2_key'),
  sort_order: integer('sort_order').default(0),
  created_at: integer('created_at', { mode: 'timestamp' }).notNull(),
})
