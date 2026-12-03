import { z } from 'zod'

export type ModelItem = {
  id: string
  label: string
  vendor: string | null
  sort_order: number
  created_at: Date
  updated_at: Date
}

/** 模型 ID（slug），prompts.model 存的就是这个值 */
export const modelIdSchema = z
  .string()
  .trim()
  .min(1, '模型 ID 不能为空')
  .max(50, '模型 ID 不能超过 50 个字符')
  .regex(/^[a-z0-9][a-z0-9.-]*$/, '模型 ID 只能包含小写字母、数字、点和连字符')

export const modelInputSchema = z.object({
  id: modelIdSchema,
  label: z.string().trim().min(1, '模型名称不能为空').max(50, '模型名称不能超过 50 个字符'),
  vendor: z
    .string()
    .trim()
    .max(50, '厂商不能超过 50 个字符')
    .optional()
    .transform((value) => value || undefined),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
})

// partial() 会保留 sort_order 的 default(0)，未传时会被误重置，这里显式覆盖为无默认值
export const modelUpdateSchema = modelInputSchema.partial().extend({
  id: modelIdSchema,
  sort_order: z.coerce.number().int().min(0).max(9999).optional(),
})

export function buildModelSelectOptions(models: ModelItem[]) {
  return models.map((model) => ({ value: model.id, label: model.label }))
}

export function buildModelFilterOptions(models: ModelItem[]) {
  return [{ value: 'all', label: '全部模型' }, ...buildModelSelectOptions(models)]
}

export function buildModelLabelMap(models: { id: string; label: string }[]) {
  return new Map(models.map((model) => [model.id, model.label]))
}

/** 历史数据可能存的是 label 或旧模型名，查不到时原样展示 */
export function resolveModelLabel(labelById: Map<string, string>, modelValue: string) {
  return labelById.get(modelValue) ?? modelValue
}
