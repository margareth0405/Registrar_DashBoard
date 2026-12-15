(() => {
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  const storageKey = 'registrar-theme'
  let choice
  try { choice = localStorage.getItem(storageKey) } catch {}
  function apply() {
    root.dataset.theme = choice === 'light' || choice === 'dark' ? choice : system.matches ? 'dark' : 'light'
    document.querySelectorAll('[data-mode]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.mode === root.dataset.theme))
    })
    window.dispatchEvent(new Event('themechange'))
  }
  apply()
  system.addEventListener('change', apply)
  window.addEventListener('storage', e => {
    if (e.key === storageKey) { choice = e.newValue; apply() }
  })
  document.addEventListener('DOMContentLoaded', () => {
    const group = document.querySelector('.theme')
    const icons = {
      light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
      dark:'<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>'
    }
    for (const [mode, icon] of Object.entries(icons)) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.mode = mode
      button.title = mode === 'light' ? 'Light mode' : 'Dark mode'
      button.setAttribute('aria-label',button.title)
      button.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg>'
      button.onclick = () => {
        choice = mode
        try { localStorage.setItem(storageKey, mode) } catch {}
        apply()
      }
      group.append(button)
    }
    apply()
  })
})()
