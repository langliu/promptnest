import { describe, expect, it } from 'vitest'

import { parseFormImageFiles, validateImageFile } from '@/lib/images'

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

describe('parseFormImageFiles', () => {
  const validFile = (name = 'a.png') => file(name, 'image/png')

  it('pairs images with thumbnails in order', () => {
    const data = new FormData()
    data.append('images', validFile('1.png'))
    data.append('images', validFile('2.png'))
    data.append('thumbnails', validFile('t1.webp'))
    data.append('thumbnails', validFile('t2.webp'))

    const { imageFiles, thumbnailFiles } = parseFormImageFiles(
      data,
      { images: 'images', thumbnails: 'thumbnails' },
      10,
    )
    expect(imageFiles.map((f) => f.name)).toEqual(['1.png', '2.png'])
    expect(thumbnailFiles.map((f) => f?.name)).toEqual(['t1.webp', 't2.webp'])
  })

  it('returns empty arrays when the form has no image fields', () => {
    const data = new FormData()
    data.append('title', 'x')
    expect(parseFormImageFiles(data, { images: 'images', thumbnails: 'thumbnails' }, 10)).toEqual({
      imageFiles: [],
      thumbnailFiles: [],
    })
  })

  it('rejects more files than the limit', () => {
    const data = new FormData()
    for (let i = 0; i < 6; i++) data.append('referenceImages', validFile(`${i}.png`))
    expect(() =>
      parseFormImageFiles(
        data,
        { images: 'referenceImages', thumbnails: 'referenceThumbnails' },
        5,
      ),
    ).toThrow('最多上传 5 张图片')
  })

  it('rejects invalid file types', () => {
    const data = new FormData()
    data.append('images', file('a.bmp', 'image/bmp'))
    expect(() =>
      parseFormImageFiles(data, { images: 'images', thumbnails: 'thumbnails' }, 10),
    ).toThrow('不支持的图片格式')
  })

  it('maps missing thumbnail slots to null, aligned by index', () => {
    const data = new FormData()
    data.append('images', validFile('1.png'))
    data.append('images', validFile('2.png'))
    data.append('thumbnails', validFile('t1.webp'))
    const { imageFiles, thumbnailFiles } = parseFormImageFiles(
      data,
      { images: 'images', thumbnails: 'thumbnails' },
      10,
    )
    expect(imageFiles).toHaveLength(2)
    expect(thumbnailFiles).toHaveLength(2)
    expect(thumbnailFiles[0]?.name).toBe('t1.webp')
    expect(thumbnailFiles[1]).toBeNull()
  })
})
