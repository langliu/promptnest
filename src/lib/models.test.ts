import { describe, expect, it } from 'vitest'

import {
  buildModelFilterOptions,
  buildModelLabelMap,
  buildModelSelectOptions,
  modelIdSchema,
  modelUpdateSchema,
  resolveModelLabel,
  type ModelItem,
} from './models'

const model = (id: string, label: string): ModelItem => ({
  id,
  label,
  vendor: null,
  sort_order: 0,
  created_at: new Date(),
  updated_at: new Date(),
})

describe('modelIdSchema', () => {
  it('accepts slugs and rejects invalid ids', () => {
    expect(modelIdSchema.parse('gpt-image-2')).toBe('gpt-image-2')
    expect(modelIdSchema.parse('grok-image-1.5')).toBe('grok-image-1.5')
    expect(modelIdSchema.safeParse('GPT Image').success).toBe(false)
    expect(modelIdSchema.safeParse('-lead').success).toBe(false)
    expect(modelIdSchema.safeParse('').success).toBe(false)
  })
})

describe('modelUpdateSchema', () => {
  it('leaves omitted sort_order undefined instead of resetting to 0', () => {
    const parsed = modelUpdateSchema.parse({ id: 'a', label: 'X' })
    expect(parsed.sort_order).toBeUndefined()
    expect(modelUpdateSchema.parse({ id: 'a', sort_order: 5 }).sort_order).toBe(5)
  })
})

describe('model options', () => {
  const models = [model('a', 'A'), model('b', 'B')]

  it('builds select and filter options in order', () => {
    expect(buildModelSelectOptions(models)).toEqual([
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ])
    expect(buildModelFilterOptions(models)[0]).toEqual({ value: 'all', label: '全部模型' })
    expect(buildModelFilterOptions(models)).toHaveLength(3)
  })

  it('resolves labels with raw fallback for legacy values', () => {
    const map = buildModelLabelMap(models)
    expect(resolveModelLabel(map, 'a')).toBe('A')
    expect(resolveModelLabel(map, 'Flux')).toBe('Flux')
  })
})
