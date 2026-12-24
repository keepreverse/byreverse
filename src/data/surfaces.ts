import { miniatures } from './miniatures.ts'
import type { Artwork } from './artworks'

// Vite hashes these local images and inlines them in the offline edition.
// The editable sources live in artwork/. A card never rasterizes an SVG on a swipe.
const previews = [
  new URL('../assets/previews/preview-01.webp', import.meta.url).href,
  new URL('../assets/previews/preview-02.webp', import.meta.url).href,
  new URL('../assets/previews/preview-03.webp', import.meta.url).href,
  new URL('../assets/previews/preview-04.webp', import.meta.url).href,
  new URL('../assets/previews/preview-05.webp', import.meta.url).href,
  new URL('../assets/previews/preview-06.webp', import.meta.url).href,
  new URL('../assets/previews/preview-07.webp', import.meta.url).href,
  new URL('../assets/previews/preview-08.webp', import.meta.url).href,
  new URL('../assets/previews/preview-09.webp', import.meta.url).href,
  new URL('../assets/previews/preview-10.webp', import.meta.url).href,
] as const

type Tone = [string, string, string, string, string, string]
const tones: Tone[] = [
  ['#100e21', '#413e79', '#aaa4f7', '#fffaff', 'Lilac', 'Сиреневые'],
  ['#210d0e', '#763e3b', '#ec9c76', '#ffecce', 'Apricot', 'Персиковые'],
  ['#05171a', '#215359', '#7ec3bd', '#e4fff6', 'Teal', 'Бирюзовые'],
  ['#180c1f', '#573a68', '#c693df', '#fceaff', 'Violet', 'Фиолетовые'],
  ['#091712', '#405a3c', '#aac593', '#f6ffdf', 'Olive', 'Оливковые'],
  ['#13131a', '#414452', '#bec4d0', '#fffffe', 'Silver', 'Серебристые'],
  ['#190d16', '#642b54', '#ef92b7', '#ffe1ea', 'Pink', 'Розовые'],
  ['#17130e', '#765736', '#ebbc7e', '#fff7de', 'Amber', 'Янтарные'],
  ['#1c0c16', '#65304c', '#d08095', '#ffe3e4', 'Rose', 'Розовые'],
  ['#080e20', '#233762', '#7a98db', '#e7f2ff', 'Blue', 'Синие'],
]

const heights = [788, 812, 850, 764, 900, 700, 842, 758, 820, 798] as const

export const samples: Artwork[] = /* @__PURE__ */ tones.map((tone, index) => {
  const width = 614
  const height = heights[index]!
  return {
    id: 'preview-' + String(index + 1).padStart(2, '0'),
    temporary: true,
    service: (['featured', 'artwork', 'workshop'] as const)[index % 3],
    accent: tone[2],
    src: previews[index]!, miniature: miniatures[index],
    kind: 'image',
    width, height,
    description: { en: tone[4] + ' gradients', ru: tone[5] + ' градиенты' },
  }
})
