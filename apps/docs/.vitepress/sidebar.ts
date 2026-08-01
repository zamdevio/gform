/**
 * Manual VitePress sidebar (srcDir: content, cleanUrls: true).
 * Update when adding, renaming, or removing pages under docs/.
 */
import type { DefaultTheme } from 'vitepress'

export const sidebar: DefaultTheme.Config['sidebar'] = {
  '/': [
    {
      text: 'Start here',
      items: [
        { text: 'Home', link: '/' },
        { text: 'Guide', link: '/GUIDE' },
        { text: 'Portable paths', link: '/PORTABLE' },
        { text: 'Install & auth', link: '/AUTH' },
      ],
    },
    {
      text: 'Reference',
      collapsed: false,
      items: [
        { text: 'Artifacts', link: '/ARTIFACTS' },
        { text: 'Policies', link: '/POLICIES' },
        { text: 'Repeat / pools', link: '/REPEAT' },
        { text: 'Limitations', link: '/LIMITATIONS' },
        { text: 'Architecture', link: '/ARCHITECTURE' },
      ],
    },
  ],
}
