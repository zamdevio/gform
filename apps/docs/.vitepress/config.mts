import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'

import { transformDocsHead } from './seo.js'
import { sidebar } from './sidebar.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = resolve(__dirname, 'public')

function docsChunkByPackage(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined
  if (id.includes('/@shikijs/langs/')) {
    const lang = id.match(/@shikijs\/langs\/([^/.]+)/)?.[1]
    return lang ? `vendor-shiki-lang-${lang}` : 'vendor-shiki-langs'
  }
  const match = id.match(/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(@[^/]+\/[^/]+|[^/]+)/)
  const pkg = match?.[1]
  if (!pkg) return undefined
  if (pkg === 'motion' || pkg === 'shiki') return undefined
  if (pkg === 'vue' || pkg === '@vue/runtime-core' || pkg === '@vue/runtime-dom') return 'vendor-vue'
  if (pkg === 'vitepress') return 'vendor-vitepress'
  return `vendor-${pkg.replace('@', '').replace('/', '-')}`
}

export default defineConfig({
  title: 'GForm',
  titleTemplate: ':title · GForm',
  description:
    'Portable, observable Google Forms automation — YAML contracts, live inspection, auth, file uploads, batches, and run artifacts.',
  lang: 'en-US',
  appearance: true,
  srcDir: 'content',
  cleanUrls: true,
  ignoreDeadLinks: true,
  sitemap: {
    hostname: 'https://thegform.pages.dev',
  },
  transformHead: transformDocsHead,
  vite: {
    publicDir,
    build: {
      rollupOptions: {
        output: {
          manualChunks: docsChunkByPackage,
        },
      },
    },
  },
  head: [
    ['link', { rel: 'icon', href: '/gform.svg', type: 'image/svg+xml' }],
    ['link', { rel: 'icon', href: '/gform.svg', sizes: 'any' }],
    ['link', { rel: 'manifest', href: '/site.webmanifest' }],
    ['meta', { name: 'theme-color', content: '#0c1220' }],
  ],
  themeConfig: {
    logo: '/gform.svg',
    siteTitle: 'GForm',
    nav: [
      { text: 'Install', link: '/install' },
      { text: 'Guide', link: '/guide' },
      {
        text: 'Commands',
        items: [
          { text: 'Overview', link: '/commands/' },
          { text: 'init', link: '/commands/init' },
          { text: 'edit', link: '/commands/edit' },
          { text: 'verify', link: '/commands/verify' },
          { text: 'run', link: '/commands/run' },
          { text: 'auth', link: '/commands/auth' },
          { text: 'list', link: '/commands/list' },
        ],
      },
      {
        text: 'Reference',
        items: [
          { text: 'Concepts', link: '/concepts' },
          { text: 'Schema', link: '/schema' },
          { text: 'Inspect & verify', link: '/inspect-verify' },
          { text: 'File uploads', link: '/file-uploads' },
          { text: 'Artifacts', link: '/artifacts' },
          { text: 'Platforms', link: '/platform' },
          { text: 'Limitations', link: '/limitations' },
          { text: 'Roadmap', link: '/roadmap' },
          { text: 'Architecture', link: '/architecture' },
        ],
      },
    ],
    sidebar,
    search: {
      provider: 'local',
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/zamdevio/gform' }],
  },
})
