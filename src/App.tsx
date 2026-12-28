import { useEffect } from 'react'
import { Sheets } from './sheets/index.tsx'
import { storageFull, usePrefs } from './state/store.ts'
import { sheets, showToast } from './state/ui.ts'
import { Toast } from './ui/Toast.tsx'
import { HistoryView } from './views/HistoryView.tsx'
import { ListView } from './views/ListView.tsx'
import { MealsView } from './views/MealsView.tsx'
import { MoreView } from './views/MoreView.tsx'
import { PrintView } from './views/PrintView.tsx'
import { SettingsView } from './views/SettingsView.tsx'
import { Sidebar, TabBar, TopBar } from './views/Shell.tsx'
import { ShopMode } from './views/ShopMode.tsx'
import { StaplesView } from './views/StaplesView.tsx'

const VIEWS = { list: ListView, staples: StaplesView, meals: MealsView, history: HistoryView, settings: SettingsView, more: MoreView }

export function App() {
  const { theme, tab, shopping } = usePrefs()
  const covered = sheets.use().length > 0
  const full = storageFull.use()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#171513' : '#FAF8F4')
  }, [theme])
  useEffect(() => {
    document.documentElement.style.overflow = covered ? 'hidden' : ''
  }, [covered])
  useEffect(() => {
    // Braces matter: newer browsers return a Promise here, which React would take for a cleanup.
    void window.scrollTo(0, 0)
  }, [tab, shopping])
  useEffect(() => {
    if (full) showToast('This browser won’t save any more. Export a backup from Settings')
  }, [full])

  const View = VIEWS[tab]
  return (
    <>
      <div inert={covered}>
        {shopping ? <ShopMode /> : (
          <div className="screen-only">
            <Sidebar />
            <TopBar />
            <main className="px-5 pt-5 pb-[calc(110px+env(safe-area-inset-bottom))] lg:ml-[260px] lg:px-10 lg:pt-14 lg:pb-24">
              <div key={tab} className="tab-pane mx-auto max-w-[860px]"><View /></div>
            </main>
            <TabBar />
          </div>
        )}
      </div>
      <PrintView />
      <Sheets />
      <Toast raised={shopping} />
    </>
  )
}
