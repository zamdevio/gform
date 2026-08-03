import type { HeadConfig } from 'vitepress'
import { DOCS_SITE_ORIGIN } from '@zamdevio/gform-core'

type DocsPageData = {
  title?: string
  description?: string
  relativePath: string
}

function absoluteDocsUrl(relativePath: string): string {
  const slug = relativePath
    .replace(/(^|\/)index\.md$/, '$1')
    .replace(/\.md$/, '')
    .replace(/\/+$/, '')
  const path = slug.length > 0 ? `/${slug}/` : '/'
  const origin = DOCS_SITE_ORIGIN.replace(/\/$/, '')
  return `${origin}${path === '//' ? '/' : path}`
}

/** Per-page Open Graph tags for VitePress. */
export function transformDocsHead(ctx: { pageData: DocsPageData }): HeadConfig[] {
  const { pageData } = ctx
  const headline = pageData.title ? `${pageData.title} · GForm` : 'GForm docs'
  const description =
    pageData.description ??
    'Portable Google Forms automation CLI — YAML configs, Playwright, soft-wall human assist.'
  const url = absoluteDocsUrl(pageData.relativePath)

  return [
    ['link', { rel: 'canonical', href: url }],
    ['meta', { property: 'og:title', content: headline }],
    ['meta', { property: 'og:description', content: description }],
    ['meta', { property: 'og:url', content: url }],
    ['meta', { property: 'og:type', content: 'article' }],
    ['meta', { property: 'og:site_name', content: 'GForm' }],
    ['meta', { name: 'twitter:card', content: 'summary' }],
    ['meta', { name: 'twitter:title', content: headline }],
    ['meta', { name: 'twitter:description', content: description }],
  ]
}
