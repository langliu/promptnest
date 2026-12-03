import { describe, expect, it } from 'vitest'

import { validateImageFile } from '@/lib/images'

const file = (name: string, type: string) => new File(['x'], name, { type })

describe('validateImageFile', () => {
  it('accepts jxl with proper mime type', () => {
    expect(validateImageFile(file('a.jxl', 'image/jxl'))).toBeNull()
  })

  it("accepts jxl when browser doesn't know the type (empty / octet-stream)", () => {
    expect(validateImageFile(file('a.JXL', ''))).toBeNull()
    expect(validateImageFile(file('a.jxl', 'application/octet-stream'))).toBeNull()
  })

  it('still rejects unknown formats and octet-stream non-jxl files', () => {
    expect(validateImageFile(file('a.bmp', 'image/bmp'))).toContain('不支持的图片格式')
    expect(validateImageFile(file('a.bin', 'application/octet-stream'))).toContain(
      '不支持的图片格式',
    )
  })
})
