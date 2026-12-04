import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, BookMarked, Images, Layers, SlidersHorizontal, Star } from 'lucide-react'

import { FerrofluidBackground } from '@/components/ferrofluid-background'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: HomePage,
})

const FERROFLUID_COLORS = ['#7c6ee6', '#a5b4fc', '#e2e8f0']

const features = [
  {
    title: '作品与参考图',
    description: '每件作品均保留高清结果图与参考图，直观呈现画面细节与创作脉络。',
    to: '/gallery' as const,
    search: undefined,
    cta: '进入作品画廊',
    icon: Layers,
  },
  {
    title: '完整提示词',
    description: '公开记录正向、负向 Prompt 与标签分类，随时查阅灵感、一键复制复用。',
    to: '/gallery' as const,
    search: { sort: 'popular' as const },
    cta: '查看热门复用',
    icon: BookMarked,
  },
  {
    title: '模型与风格归档',
    description: '清晰标注所用的图像模型与主题分类，按风格与模型快速定位喜欢的作品。',
    to: '/gallery' as const,
    search: { starred: 'starred' as const },
    cta: '浏览精选合集',
    icon: SlidersHorizontal,
  },
] as const

function HomePage() {
  return (
    <div className='relative min-h-svh overflow-x-hidden bg-[#03010A] text-white lg:h-svh lg:overflow-hidden'>
      <div aria-hidden='true' className='pointer-events-none absolute inset-0 overflow-hidden'>
        <FerrofluidBackground
          className='size-full'
          colors={FERROFLUID_COLORS}
          speed={0.22}
          scale={1.45}
          turbulence={0.65}
          fluidity={0.14}
          rimWidth={0.18}
          sharpness={2.2}
          shimmer={0.65}
          glow={1.35}
          flowDirection='down'
          opacity={0.48}
          mouseInteraction
          mouseStrength={0.7}
          mouseRadius={0.26}
          mouseDampening={0.18}
        />
        <div className='absolute -top-48 left-1/2 h-128 w-208 -translate-x-1/2 rounded-full bg-violet-500/12 blur-[120px]' />
        <div className='absolute inset-0 bg-radial from-[#03010A]/74 via-[#03010A]/40 to-transparent' />
        <div className='absolute inset-x-0 top-0 h-32 bg-linear-to-b from-[#03010A]/80 to-transparent' />
        <div className='absolute inset-x-0 bottom-0 h-72 bg-linear-to-t from-[#03010A] via-[#03010A]/88 to-transparent' />
      </div>

      <div className='relative z-10 flex min-h-svh flex-col px-6 pt-24 pb-8 sm:px-8 lg:h-svh lg:min-h-0 lg:pt-28 lg:pb-10'>
        <div className='mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-10'>
          <section className='flex min-h-0 flex-1 flex-col items-center justify-center py-6 text-center lg:py-4'>
            <div className='mb-7 inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-md'>
              <span className='size-1.5 rounded-full bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.9)]' />
              <span className='text-xs font-medium tracking-wide text-white/75 sm:text-sm'>
                个人 AI 图像作品集 · 提示词与创作记录
              </span>
            </div>

            <h1 className='bg-linear-to-b from-white via-white to-white/72 bg-clip-text text-5xl leading-[1.06] font-bold tracking-[-0.03em] text-transparent sm:text-6xl lg:text-[5.25rem]'>
              PromptNest
            </h1>

            <p className='mx-auto mt-5 max-w-2xl text-base leading-relaxed text-balance text-white/68 sm:text-lg'>
              收录个人 AI 图像创作与完整提示词，
              <br className='hidden sm:inline' />
              记录每一幅作品的生成效果、参考图与模型配方。
            </p>

            <div className='mt-9 flex flex-wrap items-center justify-center gap-3'>
              <Button
                render={<Link to='/gallery' />}
                nativeButton={false}
                className='group/cta h-11 rounded-xl border-0 bg-white px-6 text-sm font-medium text-black shadow-[0_0_32px_-10px_rgba(255,255,255,0.5)] hover:bg-white/92'
              >
                <Images className='size-4' />
                浏览画廊
                <ArrowRight className='size-4 transition-transform duration-200 group-hover/cta:translate-x-0.5' />
              </Button>

              <Button
                render={<Link to='/gallery' search={{ starred: 'starred' }} />}
                nativeButton={false}
                variant='outline'
                className='h-11 rounded-xl border-white/12 bg-white/6 px-5 text-sm font-medium text-white/90 backdrop-blur-md hover:border-white/20 hover:bg-white/10 hover:text-white dark:border-white/12 dark:bg-white/6 dark:hover:bg-white/10'
              >
                <Star className='size-4 text-violet-300' />
                精选作品
              </Button>
            </div>
          </section>

          <section className='grid shrink-0 gap-4 sm:grid-cols-3'>
            {features.map((feature) => {
              const Icon = feature.icon
              return (
                <Link
                  key={feature.title}
                  to={feature.to}
                  search={feature.search}
                  className={cn(
                    'group relative flex flex-col rounded-2xl border border-white/10 bg-[#0c0914]/72 p-5 backdrop-blur-xl',
                    'shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all duration-200',
                    'hover:-translate-y-0.5 hover:border-white/18 hover:bg-[#120e1e]/82',
                  )}
                >
                  <div className='flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/75 transition-colors duration-200 group-hover:border-white/18 group-hover:bg-white/10 group-hover:text-white'>
                    <Icon className='size-4' />
                  </div>

                  <h3 className='mt-4 text-[0.9375rem] font-semibold tracking-tight text-white/95'>
                    {feature.title}
                  </h3>

                  <p className='mt-2 flex-1 text-sm leading-relaxed text-white/55'>
                    {feature.description}
                  </p>

                  <span className='mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-white/50 transition-colors duration-200 group-hover:text-white/90'>
                    {feature.cta}
                    <ArrowRight className='size-3.5 transition-transform duration-200 group-hover:translate-x-0.5' />
                  </span>
                </Link>
              )
            })}
          </section>
        </div>
      </div>
    </div>
  )
}
