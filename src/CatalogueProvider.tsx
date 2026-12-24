import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { readCatalogue, type Catalogue } from './data/backend'
import { featured, works } from './data/catalogue'
import { available, channels } from './data/contacts'
import { services } from './data/services'
import { useLanguage } from './i18n'

const local: Catalogue = { works, featured, channels: available(channels), services: [...services] }
const context = createContext(local)
const endpoint = import.meta.env.MODE === 'offline' ? undefined : import.meta.env.VITE_CATALOG_URL

export function useCatalogue() { return useContext(context) }

export function CatalogueProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage()
  const [data, setData] = useState<Catalogue | null>(endpoint ? null : local)
  const [error, setError] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!endpoint) return
    const controller = new AbortController()
    let live = true
    const timer = setTimeout(() => controller.abort(), 12000)
    fetch(endpoint, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(response => {
        if (!response.ok) throw new Error(String(response.status))
        return response.json()
      })
      .then(readCatalogue)
      .then(result => { if (live) setData(result) })
      .catch(() => { if (live) setError(true) })
      .finally(() => clearTimeout(timer))
    return () => { live = false; clearTimeout(timer); controller.abort() }
  }, [attempt])
  if (!data) return <section className="empty" role="status">
    <p>{error ? t.loadError : t.loading}</p>
    {error && <button className="action primary" onClick={() => {
      setError(false)
      retry(n => n + 1)
    }}>{t.retry}</button>}
  </section>
  return <context.Provider value={data}>{children}</context.Provider>
}
