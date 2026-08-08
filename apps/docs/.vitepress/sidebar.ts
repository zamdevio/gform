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
        { text: 'Install', link: '/install' },
        { text: 'Guide', link: '/guide' },
        { text: 'Concepts', link: '/concepts' },
        { text: 'Agents', link: '/agents' },
      ],
    },
    {
      text: 'Build a form',
      items: [
        { text: 'Schema (YAML)', link: '/schema' },
        { text: 'Inspect & verify', link: '/inspect-verify' },
        { text: 'File uploads', link: '/file-uploads' },
        { text: 'Portable paths', link: '/portable' },
        { text: 'Platforms', link: '/platform' },
      ],
    },
    {
      text: 'Run and scale',
      items: [
        { text: 'Policies', link: '/policies' },
        { text: 'Repeat / pools', link: '/repeat' },
        { text: 'Auth', link: '/auth' },
        { text: 'Browsers', link: '/browsers' },
        { text: 'Doctor', link: '/doctor' },
      ],
    },
    {
      text: 'Debug',
      items: [
        { text: 'Artifacts', link: '/artifacts' },
        {
          text: 'Edge cases',
          collapsed: false,
          items: [
            { text: 'Overview', link: '/edge-cases/' },
            { text: 'Solved', link: '/edge-cases/solved' },
            { text: 'Unsolved', link: '/edge-cases/unsolved' },
          ],
        },
        { text: 'Limitations', link: '/limitations' },
        { text: 'Roadmap', link: '/roadmap' },
        { text: 'Architecture', link: '/architecture' },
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
        { text: 'list / view / verify / inspect', link: '/commands/list' },
        { text: 'view', link: '/commands/view' },
        { text: 'auth', link: '/commands/auth' },
        { text: 'browsers', link: '/commands/browsers' },
        { text: 'doctor', link: '/commands/doctor' },
        { text: 'policies', link: '/commands/policies' },
        { text: 'clean / delete', link: '/commands/clean' },
        { text: 'files', link: '/commands/files' },
        { text: 'restore', link: '/commands/restore' },
        { text: 'version / help', link: '/commands/version' },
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
        { text: 'view', link: '/commands/view' },
        { text: 'auth', link: '/commands/auth' },
        { text: 'browsers', link: '/commands/browsers' },
        { text: 'doctor', link: '/commands/doctor' },
        { text: 'policies', link: '/commands/policies' },
        { text: 'clean', link: '/commands/clean' },
        { text: 'delete', link: '/commands/delete' },
        { text: 'files', link: '/commands/files' },
        { text: 'restore', link: '/commands/restore' },
        { text: 'version', link: '/commands/version' },
        { text: 'help', link: '/commands/help' },
      ],
    },
  ],
}
