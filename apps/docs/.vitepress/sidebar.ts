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
        { text: 'Guide', link: '/guide' },
        { text: 'Portable paths', link: '/portable' },
        { text: 'Install & auth', link: '/auth' },
        { text: 'Browsers', link: '/browsers' },
        { text: 'Doctor', link: '/doctor' },

      ],
    },
    {
      text: 'Reference',
      collapsed: false,
      items: [
        { text: 'Artifacts', link: '/artifacts' },
        { text: 'Policies', link: '/policies' },
        { text: 'Repeat / pools', link: '/repeat' },
        { text: 'Limitations', link: '/limitations' },
        { text: 'Architecture', link: '/architecture' },
      ],
    },
  ],
}
