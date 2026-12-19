/**
 * Menus repliables (navigation, langues : <details class="rl-pop">) : Échap les referme et rend le
 * focus à leur bouton, et un clic ailleurs sur la page les referme, comme un menu ordinaire.
 */
export function initPopovers() {
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    for (const menu of document.querySelectorAll<HTMLDetailsElement>('details.rl-pop[open]')) {
      menu.open = false
      if (menu.contains(document.activeElement)) menu.querySelector<HTMLElement>('summary')?.focus()
    }
  })
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Node ? event.target : null
    for (const menu of document.querySelectorAll<HTMLDetailsElement>('details.rl-pop[open]')) {
      if (!target || !menu.contains(target)) menu.open = false
    }
  })
}
