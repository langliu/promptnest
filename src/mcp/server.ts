import { McpServer, type ServerContext } from '@modelcontextprotocol/server'
import { z } from 'zod'

import { modelIdSchema, modelInputSchema, modelUpdateSchema } from '@/lib/models'
import { listModelsFn } from '@/lib/models.functions'
import { MCP_SERVER_NAME, MCP_SERVER_VERSION } from '@/mcp/constants'
import {
  createCategory,
  createModel,
  createPrompt,
  deleteCategory,
  deleteModel,
  deletePrompt,
  getPromptById,
  listCategories,
  mcpCategoryInputSchema,
  mcpPromptInputSchema,
  mcpPromptUpdateSchema,
  recordPromptCopy,
  searchPrompts,
  updateCategory,
  updateModel,
  updatePrompt,
} from '@/mcp/data'

/** `authInfo` is set by the entry only after the Bearer key verified; its presence means admin. */
export function isAdminContext(ctx: ServerContext): boolean {
  return ctx.http?.authInfo !== undefined
}

function text(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  }
}

function failure(message: string) {
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: message }],
  }
}

function publicServerError(error: unknown) {
  return failure(error instanceof Error ? error.message : String(error))
}

const PAGINATION_NOTE =
  'Results are paginated (pageSize 20). Call again with a higher `page` to continue.'

/** Tool argument shapes reuse the zod schemas in `@/mcp/data` so validation lives in one place. */
const promptInputShape = mcpPromptInputSchema.shape
const promptUpdateShape = mcpPromptUpdateSchema.shape
const categoryInputShape = mcpCategoryInputSchema.shape

function requireAdmin(ctx: ServerContext) {
  if (!isAdminContext(ctx)) {
    return failure(
      'Unauthorized: this tool needs the MCP_API_KEY. Send `Authorization: Bearer <key>` on the MCP request.',
    )
  }
  return null
}

function registerPublicTools(server: McpServer) {
  server.registerTool(
    'promptnest_search_prompts',
    {
      description:
        'Search PromptNest prompts. Public by default (published only). Admin callers may pass status to include drafts.',
      inputSchema: {
        keyword: z.string().optional().describe('Matched against title, prompt text and tags'),
        model: z
          .string()
          .optional()
          .describe('Model id, e.g. gpt-image-2, nano-banana-2, grok-image-1.5'),
        category: z
          .union([z.literal('none'), z.number().int().positive()])
          .optional()
          .describe('Category id, or "none" for uncategorised prompts'),
        status: z
          .enum(['published', 'draft'])
          .optional()
          .describe('Admin only. Filter by publication status'),
        starred: z.boolean().optional().describe('Only starred prompts'),
        sort: z.enum(['newest', 'popular', 'starred']).optional().describe('Default newest'),
        page: z.number().int().min(1).optional().describe('Page number, starting at 1'),
      },
    },
    async (args, ctx) => {
      try {
        const isAdmin = isAdminContext(ctx)
        const result = await searchPrompts(
          { ...args, starred: args.starred ? true : undefined },
          { includeDrafts: isAdmin },
        )
        return text({
          ...result,
          note: result.pagination.hasNext ? PAGINATION_NOTE : undefined,
        })
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_get_prompt',
    {
      description: 'Get one prompt by id with images and full text. Drafts require admin auth.',
      inputSchema: { id: z.number().int().positive() },
    },
    async (args, ctx) => {
      try {
        const prompt = await getPromptById(args.id, { includeDrafts: isAdminContext(ctx) })
        if (!prompt) return failure(`Prompt ${args.id} not found`)
        return text(prompt)
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_list_categories',
    {
      description: 'List prompt categories with the number of prompts in each.',
      inputSchema: {},
    },
    async () => {
      try {
        return text(await listCategories())
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_list_models',
    {
      description: 'List the image models a prompt can be tagged with.',
      inputSchema: {},
    },
    async () =>
      text((await listModelsFn()).map(({ id, label, vendor }) => ({ id, label, vendor }))),
  )

  server.registerTool(
    'promptnest_record_copy',
    {
      description: 'Record that a published prompt was copied (increments its popularity counter).',
      inputSchema: { id: z.number().int().positive() },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        return text(await recordPromptCopy(args.id))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )
}

function registerAdminTools(server: McpServer) {
  server.registerTool(
    'promptnest_create_prompt',
    {
      description: 'Create a draft prompt. Publish it with promptnest_update_prompt draft: false.',
      inputSchema: promptInputShape,
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await createPrompt(args))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_update_prompt',
    {
      description:
        'Update a prompt (only provided fields change). Set draft: false to publish it to the gallery.',
      inputSchema: promptUpdateShape,
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await updatePrompt(args))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_delete_prompt',
    {
      description: 'Permanently delete a prompt and its images.',
      inputSchema: { id: z.number().int().positive() },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await deletePrompt(args.id))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_create_category',
    {
      description: 'Create a prompt category.',
      inputSchema: categoryInputShape,
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await createCategory(args))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_update_category',
    {
      description: 'Rename, re-describe or reorder a category.',
      inputSchema: { id: z.number().int().positive(), ...categoryInputShape },
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await updateCategory(args))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_delete_category',
    {
      description: 'Delete a category. Prompts in it become uncategorised.',
      inputSchema: { id: z.number().int().positive() },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await deleteCategory(args.id))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_create_model',
    {
      description:
        'Create an image model. id is a lowercase slug referenced by prompts and cannot be changed later.',
      inputSchema: modelInputSchema.shape,
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await createModel(args))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_update_model',
    {
      description: 'Update a model label, vendor or sort order. The id itself is immutable.',
      inputSchema: modelUpdateSchema.shape,
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await updateModel(args))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )

  server.registerTool(
    'promptnest_delete_model',
    {
      description: 'Delete a model. Fails if any prompt still references it.',
      inputSchema: { id: modelIdSchema },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args, ctx) => {
      const denied = requireAdmin(ctx)
      if (denied) return denied
      try {
        return text(await deleteModel(args.id))
      } catch (error) {
        return publicServerError(error)
      }
    },
  )
}

export function createPromptnestMcpServer(): McpServer {
  const server = new McpServer({ name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION })

  registerPublicTools(server)
  registerAdminTools(server)

  return server
}
