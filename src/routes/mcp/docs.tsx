import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ArrowRight, Check, Copy, ExternalLink, Plug } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/mcp/docs')({
  beforeLoad: ({ context, location }) => {
    if (!context.auth.isAuthenticated) {
      throw redirect({
        to: '/login',
        search: {
          redirect: location.pathname + location.searchStr + location.hash,
        },
      })
    }
  },
  head: () => ({
    meta: [{ title: 'MCP 接入 · PromptNest' }],
  }),
  component: McpPage,
})

const MCP_ENDPOINT = 'https://promptnest.langliu1216.workers.dev/mcp'

const clientConfigs = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    language: 'bash',
    code: `claude mcp add --transport http promptnest ${MCP_ENDPOINT} \\\n  --header "Authorization: Bearer <MCP_API_KEY>"`,
  },
  {
    id: 'cursor',
    label: 'Cursor',
    language: 'json',
    code: JSON.stringify(
      {
        mcpServers: {
          promptnest: {
            type: 'http',
            url: MCP_ENDPOINT,
            headers: { Authorization: 'Bearer <MCP_API_KEY>' },
          },
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'generic',
    label: 'Claude Desktop / 通用 JSON',
    language: 'json',
    code: JSON.stringify(
      {
        mcpServers: {
          promptnest: {
            type: 'http',
            url: MCP_ENDPOINT,
            headers: { Authorization: 'Bearer <MCP_API_KEY>' },
          },
        },
      },
      null,
      2,
    ),
  },
] as const

const publicTools = [
  {
    name: 'promptnest_search_prompts',
    description: '按关键词、模型、分类、星标搜索已发布提示词，支持排序和分页。',
  },
  { name: 'promptnest_get_prompt', description: '读取一条提示词的完整正文、参数和结果图。' },
  { name: 'promptnest_list_categories', description: '列出分类及每个分类下的提示词数量。' },
  { name: 'promptnest_list_models', description: '列出提示词可使用的图像模型。' },
  { name: 'promptnest_record_copy', description: '为已发布提示词累计一次复制。' },
] as const

const adminTools = [
  { name: 'promptnest_create_prompt', description: '新建草稿提示词。' },
  {
    name: 'promptnest_update_prompt',
    description: '局部更新；draft: false 发布，starred 设为精选。',
  },
  { name: 'promptnest_delete_prompt', description: '删除提示词及其结果图。' },
  { name: 'promptnest_create_category', description: '新建分类。' },
  { name: 'promptnest_update_category', description: '更新分类。' },
  { name: 'promptnest_delete_category', description: '删除分类。' },
] as const

function ToolList({
  tools,
  badge,
}: {
  tools: readonly { name: string; description: string }[]
  badge: string
}) {
  return (
    <ul className='flex flex-col gap-2'>
      {tools.map((tool) => (
        <li
          key={tool.name}
          className='flex flex-col gap-1 rounded-xl border border-white/8 bg-white/4 px-4 py-3'
        >
          <div className='flex flex-wrap items-center gap-2'>
            <code className='font-mono text-sm text-white'>{tool.name}</code>
            <span className='rounded-full border border-white/10 px-2 py-0.5 text-xs text-white/55'>
              {badge}
            </span>
          </div>
          <p className='text-sm leading-relaxed text-white/55'>{tool.description}</p>
        </li>
      ))}
    </ul>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API unavailable (e.g. insecure context); leave the button unchanged.
    }
  }

  return (
    <button
      type='button'
      onClick={handleCopy}
      className='inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-white/55 transition-colors hover:bg-white/10 hover:text-white'
      aria-label='复制'
    >
      {copied ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
      {copied ? '已复制' : '复制'}
    </button>
  )
}

function McpPage() {
  return (
    <div className='mx-auto w-full max-w-4xl px-6 pt-28 pb-16 sm:px-8'>
      <div className='inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/65'>
        <Plug className='size-3.5' />
        Model Context Protocol
      </div>
      <h1 className='mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl'>
        把 PromptNest 接进你的 AI 客户端
      </h1>
      <p className='mt-4 max-w-2xl text-base leading-relaxed text-white/55'>
        PromptNest 内置 MCP 服务器（Streamable HTTP）。接入后，Claude、Cursor
        等客户端可以直接搜索画廊里的提示词、读取正文和结果图， 带上 API Key
        还能代替你新建、发布和整理提示词。
      </p>

      <section className='mt-10'>
        <h2 className='text-lg font-medium text-white'>接入地址</h2>
        <div className='mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/8 bg-white/4 px-4 py-3'>
          <code className='min-w-0 flex-1 font-mono text-sm break-all text-white/85'>
            {MCP_ENDPOINT}
          </code>
          <CopyButton text={MCP_ENDPOINT} />
        </div>
        <p className='mt-2 text-sm text-white/45'>
          不带 Authorization 头为只读访问；管理工具需要{' '}
          <code className='font-mono text-white/70'>Authorization: Bearer &lt;MCP_API_KEY&gt;</code>
          。
        </p>
      </section>

      <section className='mt-10'>
        <h2 className='text-lg font-medium text-white'>客户端配置</h2>
        <div className='mt-3 grid gap-4 lg:grid-cols-3'>
          {clientConfigs.map((config) => (
            <div
              key={config.id}
              className='flex flex-col rounded-2xl border border-white/8 bg-white/4'
            >
              <div className='flex items-center justify-between border-b border-white/8 px-4 py-2.5'>
                <span className='text-sm font-medium text-white/85'>{config.label}</span>
                <CopyButton text={config.code} />
              </div>
              <pre className='mx-4 mt-3 mb-4 overflow-x-auto font-mono text-xs leading-relaxed whitespace-pre text-white/75'>
                {config.code}
              </pre>
            </div>
          ))}
        </div>
      </section>

      <section className='mt-10'>
        <h2 className='text-lg font-medium text-white'>可用工具</h2>
        <div className='mt-3 grid gap-4 lg:grid-cols-2'>
          <div>
            <p className='mb-3 text-sm text-white/45'>无需鉴权</p>
            <ToolList tools={publicTools} badge='公开' />
          </div>
          <div>
            <p className='mb-3 text-sm text-white/45'>需要 API Key</p>
            <ToolList tools={adminTools} badge='管理' />
          </div>
        </div>
      </section>

      <section className='mt-10 rounded-2xl border border-white/8 bg-white/4 p-5'>
        <h2 className='text-lg font-medium text-white'>curl 自检</h2>
        <p className='mt-1 text-sm text-white/55'>
          返回 serverInfo 即表示服务正常。Host 或 Origin 不匹配时会返回 403（防 DNS 重绑定）。
        </p>
        <div className='mt-3 flex items-start justify-between gap-2'>
          <pre className='min-w-0 flex-1 overflow-x-auto font-mono text-xs leading-relaxed whitespace-pre text-white/75'>
            {`curl -X ${MCP_ENDPOINT} \\\n  -H 'Content-Type: application/json' \\\n  -H 'Accept: application/json, text/event-stream' \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'`}
          </pre>
          <CopyButton
            text={`curl -X ${MCP_ENDPOINT} -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'`}
          />
        </div>
      </section>

      <div className='mt-10 flex flex-wrap items-center gap-3'>
        <Button
          render={<a href='https://modelcontextprotocol.io' target='_blank' rel='noreferrer' />}
          nativeButton={false}
          variant='outline'
          className='h-10 rounded-lg border-white/15 bg-transparent px-5 text-sm text-white hover:bg-white/8 hover:text-white'
        >
          MCP 官方文档
          <ExternalLink className='size-4' />
        </Button>
        <Button
          render={<Link to='/gallery' />}
          nativeButton={false}
          variant='outline'
          className='h-10 rounded-lg border-white/15 bg-transparent px-5 text-sm text-white hover:bg-white/8 hover:text-white'
        >
          查看画廊
          <ArrowRight className='size-4' />
        </Button>
      </div>
    </div>
  )
}
