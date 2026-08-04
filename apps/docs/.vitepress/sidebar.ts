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
        { text: 'Agents', link: '/agents' },
        { text: 'Schema', link: '/schema' },
        { text: 'File uploads', link: '/file-uploads' },
        { text: 'Portable paths', link: '/portable' },
        { text: 'Install & auth', link: '/auth' },
        { text: 'Browsers', link: '/browsers' },
        { text: 'Doctor', link: '/doctor' },
      ],
    },
    {
      text: 'Commands',
      collapsed: false,
      items: [
        { text: 'Overview', link: '/commands/' },
        { text: 'run', link: '/commands/run' },
        { text: 'init', link: '/commands/init' },
        { text: 'add / edit / rename', link: '/commands/edit' },
        { text: 'list / show / verify / inspect', link: '/commands/list' },
        { text: 'show', link: '/commands/show' },
        { text: 'auth', link: '/commands/auth' },
        { text: 'browsers', link: '/commands/browsers' },
        { text: 'doctor', link: '/commands/doctor' },
        { text: 'policies', link: '/commands/policies' },
        { text: 'clean / delete', link: '/commands/clean' },
        { text: 'restore', link: '/commands/restore' },
        { text: 'version / help', link: '/commands/version' },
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
  '/commands/': [
    {
      text: 'Commands',
      items: [
        { text: 'Overview', link: '/commands/' },
        { text: 'run', link: '/commands/run' },
        { text: 'init', link: '/commands/init' },
        { text: 'add', link: '/commands/add' },
        { text: 'edit', link: '/commands/edit' },
        { text: 'rename', link: '/commands/rename' },
        { text: 'list', link: '/commands/list' },
        { text: 'verify', link: '/commands/verify' },
        { text: 'inspect', link: '/commands/inspect' },
        { text: 'auth', link: '/commands/auth' },
        { text: 'browsers', link: '/commands/browsers' },
        { text: 'doctor', link: '/commands/doctor' },
        { text: 'policies', link: '/commands/policies' },
        { text: 'clean', link: '/commands/clean' },
        { text: 'delete', link: '/commands/delete' },
        { text: 'restore', link: '/commands/restore' },
        { text: 'version', link: '/commands/version' },
        { text: 'help', link: '/commands/help' },
      ],
    },
  ],
}
