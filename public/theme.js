(() => {
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  const storageKey = 'registrar-theme'
  let choice, button
  try { choice = localStorage.getItem(storageKey) } catch {}
  function apply() {
    root.dataset.theme = choice === 'light' || choice === 'dark' ? choice : system.matches ? 'dark' : 'light'
    if(button){
      const dark = root.dataset.theme === 'dark'
      button.setAttribute('aria-checked',String(dark))
      button.title = dark ? 'Switch to light mode' : 'Switch to dark mode'
    }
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
    button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('role','switch')
    button.setAttribute('aria-label','Dark mode')
    button.innerHTML = Object.values(icons).map(icon =>
      '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg>'
    ).join('')
    button.onclick = () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark'
      try { localStorage.setItem(storageKey, choice) } catch {}
      apply()
    }
    group.append(button)
    apply()
  })
})()
