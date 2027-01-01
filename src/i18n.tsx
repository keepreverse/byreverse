import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'

const en = {
  home: 'Home', portfolio: 'Portfolio', pricing: 'Pricing', contact: 'Contact',
  nav: 'Main navigation', switchLanguage: 'Переключить на русский', skip: 'Skip to content',
  headline: ['Steam designs', 'for every taste'], viewAll: 'View all work',
  back: 'Back', loading: 'Loading…', loadError: 'Couldn’t load the catalogue', retry: 'Try again',
  previous: 'Previous artwork', next: 'Next artwork', play: 'Play animation', pause: 'Pause animation',
  open: 'Open artwork', drag: 'Drag or use the arrow keys to browse. Press Enter to open the selected artwork.',
  featured: 'Selected works', artwork: 'Artwork', inProfile: 'In profile',
  unavailable: 'Media unavailable', commission: 'Place order',
  order: 'Order', channels: 'Contact options', service: 'Selected format',
  intro: 'Custom artwork', process: 'I create each piece from scratch. We’ll discuss the details after you order.',
  noChannels: 'Commissions are currently closed', noWorks: 'No artwork yet',
  notFound: 'Page not found', unknown: 'Artwork not found', from: 'From', quote: 'Individual quote',
  explanations: {
    featured: 'One continuous canvas',
    artwork: 'Main canvas and synced side panel',
    workshop: 'One animation across five panels',
    profile: 'Matching profile elements',
  },
  platforms: {
    telegram: 'Telegram', bot: 'Telegram bot', vk: 'VK Shop', steam: 'Steam',
    discord: 'Discord', funpay: 'FunPay', forum: 'Forum listing',
  } as Record<string, string>,
}

const ru: typeof en = {
  home: 'Главная', portfolio: 'Портфолио', pricing: 'Цены', contact: 'Контакты',
  nav: 'Основная навигация', switchLanguage: 'Switch to English', skip: 'Перейти к содержимому',
  headline: ['Оформление Steam', 'на любой вкус'], viewAll: 'Смотреть работы',
  back: 'Назад', loading: 'Загрузка…', loadError: 'Не удалось загрузить каталог', retry: 'Повторить',
  previous: 'Предыдущая работа', next: 'Следующая работа', play: 'Включить анимацию', pause: 'Приостановить анимацию',
  open: 'Открыть работу', drag: 'Листайте перетаскиванием или стрелками. Нажмите Enter, чтобы открыть выбранную работу.',
  featured: 'Избранные работы', artwork: 'Работа', inProfile: 'В профиле',
  unavailable: 'Не удалось загрузить файл', commission: 'Сделать заказ',
  order: 'Заказать', channels: 'Способы связи', service: 'Выбранный формат',
  intro: 'Индивидуальный заказ', process: 'Каждую работу создаю с нуля. Детали обсудим после заказа.',
  noChannels: 'Приём заказов пока закрыт', noWorks: 'В портфолио пока нет работ',
  notFound: 'Страница не найдена', unknown: 'Работа не найдена', from: 'От', quote: 'По запросу',
  explanations: {
    featured: 'Цельное полотно',
    artwork: 'Основное полотно и синхронная боковая панель',
    workshop: 'Одна анимация на пяти панелях',
    profile: 'Все элементы профиля в одном стиле',
  },
  platforms: {
    telegram: 'Telegram', bot: 'Бот в Telegram', vk: 'Магазин ВКонтакте', steam: 'Steam',
    discord: 'Discord', funpay: 'FunPay', forum: 'Страница на форуме',
  },
}

type Language = 'en' | 'ru'
const LanguageContext = createContext<{
  lang: Language; t: typeof en; change: (key: Language) => void
}>({ lang: 'en', t: en, change: () => undefined })

// The two alphabets live in separate WOFF2 files. Warm both as soon as the
// stylesheet is ready, so a first language change never paints fallback text.
function warmFonts() {
  return Promise.allSettled([
    document.fonts.load('600 16px "Manrope Variable"', 'AaЯя'),
    document.fonts.load('600 16px "Unbounded Variable"', 'AaЯя'),
    document.fonts.load('470 20px "Price figures"', '0123456789, ₽'),
  ])
}
let fonts: ReturnType<typeof warmFonts> | undefined

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>(() => {
    try { return localStorage.getItem('reverse.language') === 'ru' ? 'ru' : 'en' }
    catch { return 'en' }
  })
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    // WebKit can recreate the font faces when the document language changes.
    fonts = warmFonts()
    try { localStorage.setItem('reverse.language', lang) } catch { /* private browsing */ }
  }, [lang])
  async function change(next: Language) {
    // Keep language selection usable even if a font request stalls.
    let timeout = 0
    await Promise.race([fonts, new Promise(resolve => { timeout = window.setTimeout(resolve, 1500) })])
    clearTimeout(timeout)
    setLang(next)
  }
  return <LanguageContext.Provider value={{ lang, t: lang === 'ru' ? ru : en, change }}>
    {children}
  </LanguageContext.Provider>
}

export function useLanguage() { return useContext(LanguageContext) }
