type Platform = 'telegram' | 'bot' | 'vk' | 'steam' | 'discord' | 'funpay' | 'forum'
export type Channel = { platform: Platform; url: string; enabled: boolean; name?: string }

export const channels: Channel[] = [
  { platform: 'telegram', enabled: false, url: '' },
  { platform: 'bot', enabled: false, url: '' },
  { platform: 'vk', enabled: false, url: '' },
  { platform: 'steam', enabled: false, url: '' },
  { platform: 'discord', enabled: false, url: '' },
  { platform: 'funpay', enabled: false, url: '' },
  { platform: 'forum', enabled: false, url: '' },
]

// Only show complete, enabled destinations. Multiple forum listings can have their own names.
export function available(input: readonly Channel[]): Channel[] {
  return input.filter(({ enabled, url }) => {
    if (!enabled || !url || /\s/.test(url)) return false
    try {
      const target = new URL(url)
      return target.protocol === 'https:' && target.hostname.includes('.') &&
        !target.username && !target.password && (target.pathname.length > 1 || !!target.search)
    } catch {
      return false
    }
  })
}
