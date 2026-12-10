export function initToc() {
  /**
   * Section en cours de lecture signalée dans le sommaire (aria-current). Aucun écouteur de
   * défilement : l'observateur ne se déclenche que lorsqu'un titre franchit le haut de l'écran, et
   * le recalcul se fait au plus une fois par image.
   */
  for (const toc of document.querySelectorAll<HTMLElement>('.rl-toc')) {
    const links = [...toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
    const targets = links.flatMap((link) => {
      const target = document.getElementById(decodeURIComponent(link.hash.slice(1)))
      return target ? [{ link, target }] : []
    })
    if (targets.length === 0) continue
    let current: HTMLAnchorElement | undefined
    let pending = false
    const update = () => {
      pending = false
      const line = window.innerHeight * 0.15
      const active = targets
        .filter(({ target }) => target.getBoundingClientRect().top <= line)
        .at(-1)
      const link = active?.link
      if (link === current) return
      current?.removeAttribute('aria-current')
      link?.setAttribute('aria-current', 'location')
      current = link
    }
    const schedule = () => {
      if (pending) return
      pending = true
      requestAnimationFrame(update)
    }
    const observer = new IntersectionObserver(schedule, { rootMargin: '0px 0px -85% 0px' })
    for (const { target } of targets) observer.observe(target)
    schedule()
  }
}
