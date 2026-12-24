import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { build, loadEnv } from 'vite'
import { artworks } from './src/data/artworks.ts'
import { samples } from './src/data/surfaces.ts'

// Keep the published project path compatible with existing bookmarks.
// The root and project builds share the same catalogue and deep links.
const root = process.argv.includes('--root')
const base = (root ? '/' : process.env.PAGES_BASE ?? '/byreverse').replace(/\/+$/, '') + '/'
if (!/^\/(?:[A-Za-z0-9._-]+\/)*$/.test(base)) throw new Error('Invalid Pages base path')
const outDir = root ? 'dist' : 'dist-pages'
const publicWorks = artworks.filter(item => item.platform !== 'discord' && !item.temporary)
const remote = loadEnv(root ? 'production' : 'pages', process.cwd()).VITE_CATALOG_URL
const preview = !remote && !publicWorks.length && process.env.PAGES_PREVIEW !== 'false'
const list = preview ? samples : publicWorks
await build({ mode: preview ? 'pages' : 'production', base, build: { outDir } })
let page = await readFile(outDir + '/index.html', 'utf8')
if (preview) {
  page = page.replace('<head>', '<head>\n    <meta name="robots" content="noindex" />')
  await writeFile(outDir + '/index.html', page)
}
const paths = ['contact', 'pricing', 'portfolio']
for (const work of list) {
  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(work.id)) throw new Error('Invalid artwork id')
  paths.push('portfolio/' + work.id)
}
// Direct entry and refresh on Pages should return 200 for every known route.
// 404.html also boots the router for future IDs from a remote catalogue.
for (const path of paths) {
  await mkdir(outDir + '/' + path, { recursive: true })
  await writeFile(outDir + '/' + path + '/index.html', page)
}
await writeFile(outDir + '/404.html', page)
await writeFile(outDir + '/.nojekyll', '')
console.log('Pages', base, preview ? 'preview' : 'release', paths.length + 1, 'routes')
