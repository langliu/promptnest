import { AlertCircle, ArrowLeft, ArrowRight, Loader2, X } from 'lucide-react'
import { useState } from 'react'

import { ImageUpload, type PendingImage } from '@/components/image-upload'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { MAX_PROMPT_IMAGES, MAX_REFERENCE_IMAGES } from '@/lib/images'
import { formatPromptTags } from '@/lib/prompt-tags'
import { cn } from '@/lib/utils'

export type ExistingPromptImage = {
  id: number
  url: string
  sort_order?: number | null
}

export type PromptCategoryOption = {
  value: string
  label: string
}

export type PromptFormValues = {
  title: string
  prompt: string
  negative_prompt: string
  model: string
  category_id: string
  tags: string
}

/** 在数组内交换一个 id 与相邻位；越界时原样返回。 */
function moveId(list: number[], id: number, direction: -1 | 1): number[] {
  const index = list.indexOf(id)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= list.length) return list

  const next = [...list]
  ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
  return next
}

type PromptFormProps = {
  mode: 'create' | 'edit'
  categoryOptions: PromptCategoryOption[]
  modelOptions: PromptCategoryOption[]
  initialValues?: Partial<PromptFormValues>
  existingImages?: ExistingPromptImage[]
  existingReferenceImages?: ExistingPromptImage[]
  submitLabel?: string
  onSubmit: (payload: {
    formData: PromptFormValues
    images: PendingImage[]
    removeImageIds: number[]
    imageOrder: number[]
    referenceImages: PendingImage[]
    removeReferenceImageIds: number[]
    referenceImageOrder: number[]
  }) => Promise<void>
  onCancel?: () => void
}

const defaultValues: PromptFormValues = {
  title: '',
  prompt: '',
  negative_prompt: '',
  model: '',
  category_id: 'none',
  tags: '',
}

export function PromptForm({
  mode,
  categoryOptions,
  modelOptions,
  initialValues,
  existingImages = [],
  existingReferenceImages = [],
  submitLabel,
  onSubmit,
  onCancel,
}: PromptFormProps) {
  const [formData, setFormData] = useState<PromptFormValues>({
    ...defaultValues,
    ...initialValues,
    model: initialValues?.model || modelOptions[0]?.value || '',
  })
  const [images, setImages] = useState<PendingImage[]>([])
  const [referenceImages, setReferenceImages] = useState<PendingImage[]>([])
  const [existingImageOrder, setExistingImageOrder] = useState(() =>
    [...existingImages]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((image) => image.id),
  )
  const [removeImageIds, setRemoveImageIds] = useState<number[]>([])
  const [existingReferenceImageOrder, setExistingReferenceImageOrder] = useState(() =>
    [...existingReferenceImages]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((image) => image.id),
  )
  const [removeReferenceImageIds, setRemoveReferenceImageIds] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const [referenceImageError, setReferenceImageError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const existingImagesById = new Map(existingImages.map((image) => [image.id, image]))
  const visibleExistingImages = existingImageOrder
    .map((id) => existingImagesById.get(id))
    .filter((image): image is ExistingPromptImage => Boolean(image))
    .filter((image) => !removeImageIds.includes(image.id))
  const maxNewImages =
    mode === 'edit'
      ? Math.max(0, MAX_PROMPT_IMAGES - visibleExistingImages.length)
      : MAX_PROMPT_IMAGES

  const existingReferenceImagesById = new Map(
    existingReferenceImages.map((image) => [image.id, image]),
  )
  const visibleExistingReferenceImages = existingReferenceImageOrder
    .map((id) => existingReferenceImagesById.get(id))
    .filter((image): image is ExistingPromptImage => Boolean(image))
    .filter((image) => !removeReferenceImageIds.includes(image.id))
  const maxNewReferenceImages =
    mode === 'edit'
      ? Math.max(0, MAX_REFERENCE_IMAGES - visibleExistingReferenceImages.length)
      : MAX_REFERENCE_IMAGES

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      await onSubmit({
        formData,
        images,
        removeImageIds,
        imageOrder: visibleExistingImages.map((image) => image.id),
        referenceImages,
        removeReferenceImageIds,
        referenceImageOrder: visibleExistingReferenceImages.map((image) => image.id),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试')
    } finally {
      setIsSubmitting(false)
    }
  }

  const moveExistingImage = (id: number, direction: -1 | 1) => {
    setExistingImageOrder((current) => {
      return moveId(current, id, direction)
    })
  }

  const moveExistingReferenceImage = (id: number, direction: -1 | 1) => {
    setExistingReferenceImageOrder((current) => {
      return moveId(current, id, direction)
    })
  }

  return (
    <form onSubmit={handleSubmit} className='space-y-6'>
      {error && (
        <Alert variant='destructive'>
          <AlertCircle />
          <AlertTitle>保存失败</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className='space-y-2'>
        <Label htmlFor='title'>标题</Label>
        <Input
          id='title'
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder='给这个 Prompt 起个名字'
          required
          disabled={isSubmitting}
        />
      </div>

      <div className='space-y-2'>
        <Label htmlFor='prompt'>正向 Prompt</Label>
        <Textarea
          id='prompt'
          value={formData.prompt}
          onChange={(e) => setFormData({ ...formData, prompt: e.target.value })}
          className='min-h-40'
          placeholder='输入详细的提示词...'
          required
          disabled={isSubmitting}
        />
      </div>

      <div className='space-y-2'>
        <Label htmlFor='negative_prompt'>负向 Prompt</Label>
        <Textarea
          id='negative_prompt'
          value={formData.negative_prompt}
          onChange={(e) => setFormData({ ...formData, negative_prompt: e.target.value })}
          className='min-h-24'
          placeholder='不需要的内容...'
          disabled={isSubmitting}
        />
      </div>

      {mode === 'edit' && visibleExistingImages.length > 0 && (
        <ExistingImageGrid
          label='已有结果图'
          images={visibleExistingImages}
          disabled={isSubmitting}
          onMove={moveExistingImage}
          onRemove={(id) => setRemoveImageIds((current) => [...current, id])}
        />
      )}

      <div className='space-y-2'>
        <Label>{mode === 'edit' ? '新增结果图' : '结果图'}</Label>
        <ImageUpload
          images={images}
          onChange={setImages}
          disabled={isSubmitting}
          error={imageError}
          maxImages={maxNewImages}
          onError={setImageError}
        />
      </div>

      {mode === 'edit' && visibleExistingReferenceImages.length > 0 && (
        <ExistingImageGrid
          label='已有参考图'
          images={visibleExistingReferenceImages}
          disabled={isSubmitting}
          onMove={moveExistingReferenceImage}
          onRemove={(id) => setRemoveReferenceImageIds((current) => [...current, id])}
        />
      )}

      <div className='space-y-2'>
        <div className='flex items-baseline justify-between gap-2'>
          <Label>{mode === 'edit' ? '新增参考图' : '参考图'}</Label>
          <span className='text-muted-foreground text-xs'>给 AI 的参考素材，最多 5 张</span>
        </div>
        <ImageUpload
          images={referenceImages}
          onChange={setReferenceImages}
          disabled={isSubmitting}
          error={referenceImageError}
          maxImages={maxNewReferenceImages}
          onError={setReferenceImageError}
        />
      </div>

      <div className='grid grid-cols-1 gap-6 sm:grid-cols-2'>
        <div className='space-y-2'>
          <Label htmlFor='model'>模型</Label>
          <Select
            value={formData.model}
            items={modelOptions}
            onValueChange={(value) =>
              setFormData({
                ...formData,
                model: value ?? modelOptions[0]?.value ?? '',
              })
            }
            disabled={isSubmitting}
          >
            <SelectTrigger id='model' className='w-full'>
              <SelectValue placeholder='选择模型' />
            </SelectTrigger>
            <SelectContent>
              {modelOptions.map((model) => (
                <SelectItem key={model.value} value={model.value}>
                  {model.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className='space-y-2'>
          <Label htmlFor='category_id'>分类</Label>
          <Select
            value={formData.category_id}
            items={categoryOptions}
            onValueChange={(value) =>
              setFormData({
                ...formData,
                category_id: value ?? 'none',
              })
            }
            disabled={isSubmitting}
          >
            <SelectTrigger id='category_id' className='w-full'>
              <SelectValue placeholder='选择分类' />
            </SelectTrigger>
            <SelectContent>
              {categoryOptions.map((category) => (
                <SelectItem key={category.value} value={category.value}>
                  {category.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className='space-y-2'>
        <Label htmlFor='tags'>标签（逗号分隔）</Label>
        <Input
          id='tags'
          value={formData.tags}
          onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
          onBlur={() => setFormData({ ...formData, tags: formatPromptTags(formData.tags) ?? '' })}
          placeholder='写实, 赛博朋克, 肖像'
          disabled={isSubmitting}
        />
        <p className='text-muted-foreground text-xs'>
          支持逗号、顿号、分号或换行分隔，保存时会自动去重。
        </p>
      </div>

      <div className='flex flex-wrap gap-3 pt-2'>
        <Button type='submit' size='lg' disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className='animate-spin' data-icon='inline-start' />
              保存中...
            </>
          ) : (
            (submitLabel ?? (mode === 'create' ? '创建 Prompt' : '保存修改'))
          )}
        </Button>
        {onCancel && (
          <Button
            type='button'
            variant='outline'
            size='lg'
            disabled={isSubmitting}
            onClick={onCancel}
          >
            取消
          </Button>
        )}
      </div>
    </form>
  )
}

/** 编辑模式下展示一组已保存的图片（结果图或参考图），支持排序与移除。 */
function ExistingImageGrid({
  label,
  images,
  disabled,
  onMove,
  onRemove,
}: {
  label: string
  images: ExistingPromptImage[]
  disabled: boolean
  onMove: (id: number, direction: -1 | 1) => void
  onRemove: (id: number) => void
}) {
  return (
    <div className='space-y-2'>
      <Label>{label}</Label>
      <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
        {images.map((image, index) => (
          <div
            key={image.id}
            className='group border-border relative overflow-hidden rounded-lg border'
          >
            <img src={image.url} alt='' className='aspect-square w-full object-cover' />
            <div className='absolute top-1.5 left-1.5 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100'>
              <Button
                type='button'
                variant='secondary'
                size='icon-xs'
                disabled={disabled || index === 0}
                aria-label='前移图片'
                onClick={() => onMove(image.id, -1)}
              >
                <ArrowLeft />
              </Button>
              <Button
                type='button'
                variant='secondary'
                size='icon-xs'
                disabled={disabled || index === images.length - 1}
                aria-label='后移图片'
                onClick={() => onMove(image.id, 1)}
              >
                <ArrowRight />
              </Button>
            </div>
            <button
              type='button'
              onClick={() => onRemove(image.id)}
              disabled={disabled}
              className={cn(
                'absolute top-1.5 right-1.5 flex size-6 items-center justify-center',
                'rounded-full bg-black/60 text-white opacity-0 transition-opacity',
                'group-hover:opacity-100',
              )}
              aria-label='移除图片'
            >
              <X className='size-3.5' />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
