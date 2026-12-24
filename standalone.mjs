// Produce an offline design preview. No server, paths outside this file, or CDN.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const { output } = await build({
  mode: 'offline',
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: 256 * 1024,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const entry = output.find(asset => asset.isEntry)
const style = output.find(asset => asset.fileName.endsWith('.css'))
const template = output.find(asset => asset.fileName === 'index.html')
if (!entry || !style || !template) throw new Error('Не удалось собрать автономный просмотр')

const icon = async (name, type) => 'data:image/' + type + ';base64,' + (await readFile('public/brand/' + name)).toString('base64')
const notices = await Promise.all(['Manrope', 'Unbounded'].map(name =>
  readFile('public/' + name + '-OFL.txt', 'utf8')))
const js = entry.code.replace(/<\/script/gi, '<\\/script')
const css = String(style.source)
const html = String(template.source)
  .replace('/brand/favicon.svg?v=rd1', await icon('favicon.svg', 'svg+xml'))
  .replace('/brand/favicon-32.png?v=rd1', await icon('favicon-32.png', 'png'))
  .replace('/brand/apple-touch-icon.png?v=rd1', await icon('apple-touch-icon.png', 'png'))
  .replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/, () => '<script type="module">' + js + '</script>')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace('</body>', () => '<!--\n' + notices.join('\n\n') + '\n-->\n</body>')

if (!html.includes(js) || !html.includes(css) || /(?:href|src)="\/assets\/|url\(\/assets\//.test(html)) {
  throw new Error('В файле остались ссылки на внешние ресурсы сборки')
}
await mkdir('dist-local', { recursive: true })
await writeFile('dist-local/byreverse.html', html)
console.log('Готово — dist-local/byreverse.html')
