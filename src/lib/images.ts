export const MAX_PROMPT_IMAGES = 10
export const MAX_REFERENCE_IMAGES = 5
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024
export const THUMBNAIL_MAX_SIZE = 960
export const THUMBNAIL_QUALITY = 0.9

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/jxl',
] as const

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number]

export function getImageUrl(r2Key: string, fallbackKey?: string) {
  const params = new URLSearchParams({ key: r2Key })
  if (fallbackKey) {
    params.set('fallback', fallbackKey)
  }
  return `/api/images?${params.toString()}`
}

export function getThumbnailKey(r2Key: string) {
  const match = r2Key.match(/^(prompts\/[^/]+)\/([^/]+)$/)
  if (!match) return null

  const [, directory, fileName] = match
  const baseName = fileName.replace(/\.[^.]+$/, '')
  return `${directory}/thumbs/${baseName}.webp`
}

export function getThumbnailUrl(r2Key: string, storedThumbnailKey?: string | null) {
  const thumbnailKey = storedThumbnailKey ?? getThumbnailKey(r2Key)
  return thumbnailKey ? getImageUrl(thumbnailKey, r2Key) : getImageUrl(r2Key)
}

export function isAllowedImageType(type: string): type is AllowedImageType {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type)
}

export function validateImageFile(file: File) {
  // 不认识 JXL 的浏览器（如 Chrome）file.type 为空，经 FormData 上传后变成 application/octet-stream
  const isJxl =
    /\.jxl$/i.test(file.name) && (file.type === '' || file.type === 'application/octet-stream')
  if (!isAllowedImageType(file.type) && !isJxl) {
    return `不支持的图片格式：${file.name}`
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `图片 ${file.name} 超过 5MB 限制`
  }
  return null
}

/** 从 FormData 里解析一组图片和对应的客户端缩略图，校验类型、大小和数量上限。 */
export function parseFormImageFiles(
  data: FormData,
  fields: { images: string; thumbnails: string },
  maxImages: number,
) {
  const imageFiles = data
    .getAll(fields.images)
    .filter((entry): entry is File => entry instanceof File)
  const thumbnailFiles = data
    .getAll(fields.thumbnails)
    .map((entry) => (entry instanceof File && entry.size > 0 ? entry : null))
    .slice(0, imageFiles.length)
  while (thumbnailFiles.length < imageFiles.length) {
    thumbnailFiles.push(null)
  }

  if (imageFiles.length > maxImages) {
    throw new Error(`最多上传 ${maxImages} 张图片`)
  }

  for (const file of imageFiles) {
    const error = validateImageFile(file)
    if (error) throw new Error(error)
  }
  for (const file of thumbnailFiles) {
    if (!file) continue
    const error = validateImageFile(file)
    if (error) throw new Error(error)
  }

  return { imageFiles, thumbnailFiles }
}

export function buildPromptImageKey(promptId: number, fileName: string) {
  const ext = fileName.split('.').pop()?.toLowerCase() || 'jpg'
  return `prompts/${promptId}/${crypto.randomUUID()}.${ext}`
}

export function buildPromptImageKeys(promptId: number, fileName: string) {
  const imageKey = buildPromptImageKey(promptId, fileName)
  const thumbnailKey = getThumbnailKey(imageKey)

  if (!thumbnailKey) {
    throw new Error('缩略图路径生成失败')
  }

  return { imageKey, thumbnailKey }
}
