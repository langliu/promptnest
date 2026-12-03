import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { format } from 'date-fns'
import { Cpu, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { AdminPageHeader, AdminPageShell } from '@/components/admin/admin-page-shell'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { ModelItem } from '@/lib/models'
import { createModelFn, deleteModelFn, listModelsFn, updateModelFn } from '@/lib/models.functions'

type ModelFormState = {
  id: string
  label: string
  vendor: string
  sort_order: string
}

const emptyForm: ModelFormState = {
  id: '',
  label: '',
  vendor: '',
  sort_order: '0',
}

export const Route = createFileRoute('/_authenticated/admin/models/')({
  loader: async () => {
    const models = await listModelsFn()
    return { models }
  },
  component: AdminModelsPage,
})

function AdminModelsPage() {
  const { models } = Route.useLoaderData()
  const router = useRouter()
  const createModel = useServerFn(createModelFn)
  const updateModel = useServerFn(updateModelFn)
  const deleteModel = useServerFn(deleteModelFn)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingModel, setEditingModel] = useState<ModelItem | null>(null)
  const [form, setForm] = useState<ModelFormState>(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ModelItem | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const openCreateDialog = () => {
    setEditingModel(null)
    setForm(emptyForm)
    setFormError(null)
    setDialogOpen(true)
  }

  const openEditDialog = (model: ModelItem) => {
    setEditingModel(model)
    setForm({
      id: model.id,
      label: model.label,
      vendor: model.vendor ?? '',
      sort_order: String(model.sort_order),
    })
    setFormError(null)
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    setIsSubmitting(true)

    const payload = {
      id: form.id.trim(),
      label: form.label.trim(),
      vendor: form.vendor.trim() || undefined,
      sort_order: Number(form.sort_order || 0),
    }

    try {
      if (editingModel) {
        await updateModel({ data: payload })
      } else {
        await createModel({ data: payload })
      }
      setDialogOpen(false)
      await router.invalidate()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : '保存失败，请重试')
    } finally {
      setIsSubmitting(false)
    }
  }

  const openDeleteDialog = (model: ModelItem) => {
    setDeleteTarget(model)
    setDeleteError(null)
    setDeleteDialogOpen(true)
  }

  const handleDeleteDialogOpenChange = (open: boolean) => {
    setDeleteDialogOpen(open)
    if (!open) {
      setDeleteTarget(null)
      setDeleteError(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return

    setDeleteError(null)
    setIsDeleting(true)

    try {
      await deleteModel({ data: { id: deleteTarget.id } })
      setDeleteDialogOpen(false)
      setDeleteTarget(null)
      await router.invalidate()
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : '删除失败，请重试')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AdminPageShell
      header={
        <AdminPageHeader
          title='模型管理'
          description='维护可选的图像模型，供 Prompt 表单、筛选与 MCP 使用'
          action={
            <Button onClick={openCreateDialog}>
              <Plus data-icon='inline-start' />
              新建模型
            </Button>
          }
        />
      }
      contentClassName='space-y-6 p-6'
    >
      <div className='border-border bg-card overflow-hidden rounded-xl border'>
        <div className='overflow-x-auto'>
          <table className='w-full min-w-[920px] table-fixed text-left text-sm'>
            <colgroup>
              <col className='w-48' />
              <col className='w-48' />
              <col className='w-32' />
              <col className='w-24' />
              <col className='w-40' />
              <col className='w-40' />
              <col className='w-44' />
            </colgroup>
            <thead className='border-border bg-muted/40 border-b'>
              <tr>
                <th className='px-4 py-3 font-medium whitespace-nowrap'>ID</th>
                <th className='px-4 py-3 font-medium whitespace-nowrap'>名称</th>
                <th className='px-4 py-3 font-medium whitespace-nowrap'>厂商</th>
                <th className='px-4 py-3 font-medium whitespace-nowrap'>排序</th>
                <th className='px-4 py-3 font-medium whitespace-nowrap'>创建时间</th>
                <th className='px-4 py-3 font-medium whitespace-nowrap'>更新时间</th>
                <th className='bg-muted sticky right-0 z-20 px-4 py-3 font-medium whitespace-nowrap shadow-[-12px_0_18px_-18px_rgba(0,0,0,0.8)]'>
                  操作
                </th>
              </tr>
            </thead>
            <tbody>
              {models.length === 0 ? (
                <tr>
                  <td colSpan={7} className='text-muted-foreground px-4 py-12 text-center'>
                    <div className='flex flex-col items-center gap-2'>
                      <Cpu className='text-muted-foreground/60 size-8' />
                      <p>暂无模型，点击右上角新建模型</p>
                    </div>
                  </td>
                </tr>
              ) : (
                models.map((model) => (
                  <tr key={model.id} className='border-border/70 border-b last:border-0'>
                    <td className='text-muted-foreground px-4 py-3'>{model.id}</td>
                    <td className='px-4 py-3 font-medium'>{model.label}</td>
                    <td className='text-muted-foreground px-4 py-3'>{model.vendor || '-'}</td>
                    <td className='px-4 py-3 whitespace-nowrap'>{model.sort_order}</td>
                    <td className='text-muted-foreground px-4 py-3 whitespace-nowrap'>
                      {format(model.created_at, 'yyyy-MM-dd HH:mm')}
                    </td>
                    <td className='text-muted-foreground px-4 py-3 whitespace-nowrap'>
                      {format(model.updated_at, 'yyyy-MM-dd HH:mm')}
                    </td>
                    <td className='bg-card sticky right-0 z-10 px-4 py-3 shadow-[-12px_0_18px_-18px_rgba(0,0,0,0.8)]'>
                      <div className='flex gap-2'>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          onClick={() => openEditDialog(model)}
                        >
                          <Pencil data-icon='inline-start' />
                          编辑
                        </Button>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          disabled={isDeleting && deleteTarget?.id === model.id}
                          onClick={() => openDeleteDialog(model)}
                        >
                          <Trash2 data-icon='inline-start' />
                          删除
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className='border-border border-t px-4 py-3'>
          <p className='text-muted-foreground text-sm'>共 {models.length} 个模型</p>
        </div>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={handleDeleteDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除模型</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除模型「{deleteTarget?.label}」吗？被提示词引用的模型无法删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p className='text-destructive text-sm'>{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant='destructive'
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault()
                void handleConfirmDelete()
              }}
            >
              {isDeleting ? '删除中...' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{editingModel ? '编辑模型' : '新建模型'}</DialogTitle>
            <DialogDescription>
              {editingModel
                ? 'ID 已被提示词引用，不可修改；可调整名称、厂商和排序。'
                : 'ID 为小写字母、数字、点或短横线组成的标识，创建后不可修改。'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='model-id'>ID</Label>
              <Input
                id='model-id'
                value={form.id}
                onChange={(e) => setForm((previous) => ({ ...previous, id: e.target.value }))}
                placeholder='例如：gpt-image-2'
                required
                maxLength={50}
                disabled={!!editingModel}
                pattern='[a-z0-9][a-z0-9.\-]*'
                title='小写字母或数字开头，可包含小写字母、数字、点和短横线'
              />
            </div>

            <div className='space-y-2'>
              <Label htmlFor='model-label'>名称</Label>
              <Input
                id='model-label'
                value={form.label}
                onChange={(e) => setForm((previous) => ({ ...previous, label: e.target.value }))}
                placeholder='例如：GPT-Image 2.0'
                required
                maxLength={50}
              />
            </div>

            <div className='space-y-2'>
              <Label htmlFor='model-vendor'>厂商</Label>
              <Input
                id='model-vendor'
                value={form.vendor}
                onChange={(e) => setForm((previous) => ({ ...previous, vendor: e.target.value }))}
                placeholder='可选，例如：OpenAI'
                maxLength={50}
              />
            </div>

            <div className='space-y-2'>
              <Label htmlFor='model-sort-order'>排序</Label>
              <Input
                id='model-sort-order'
                type='number'
                min={0}
                max={9999}
                value={form.sort_order}
                onChange={(e) =>
                  setForm((previous) => ({ ...previous, sort_order: e.target.value }))
                }
              />
              <p className='text-muted-foreground text-xs'>数字越小越靠前，默认为 0</p>
            </div>

            {formError && <p className='text-destructive text-sm'>{formError}</p>}

            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type='submit' disabled={isSubmitting}>
                {isSubmitting ? '保存中...' : editingModel ? '保存修改' : '创建模型'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminPageShell>
  )
}
