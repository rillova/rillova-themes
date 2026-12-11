/**
 * Menus repliables (navigation, langues : <details class="rl-pop">) : Échap les referme et rend le
 * focus à leur bouton, comme un menu ordinaire.
 */
export function initPopovers() {
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    for (const menu of document.querySelectorAll<HTMLDetailsElement>('details.rl-pop[open]')) {
      menu.open = false
      if (menu.contains(document.activeElement)) menu.querySelector<HTMLElement>('summary')?.focus()
    }
  })
}
