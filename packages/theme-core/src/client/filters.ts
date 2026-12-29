/** Applique filtres et tri à la liste : masque les produits exclus, réordonne, annonce le résultat. */
export function initFilters() {
  for (const form of document.querySelectorAll<HTMLFormElement>('form[data-rl-filters]')) {
    const list = document.getElementById(form.dataset.list ?? '')
    if (!list) continue
    const items = [...list.querySelectorAll<HTMLElement>(':scope > li')]
    const status = document.querySelector<HTMLElement>(
      `[data-rl-filters-status="${form.dataset.list ?? ''}"]`,
    )

    const apply = () => {
      const data = new FormData(form)
      const visible = items.filter((item) => {
        for (const field of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]')) {
          if (field.name === 'sort') continue
          const value =
            field instanceof HTMLInputElement && field.type === 'checkbox'
              ? field.checked
                ? 'true'
                : ''
              : String(data.get(field.name) ?? '')
          if (!value) continue
          const own =
            field.name === 'price'
              ? item.dataset.price
              : (item.getAttribute(`data-attr-${field.name.slice(5)}`) ?? undefined)
          if (own === undefined || own === '') return false
          const mode = field.dataset.mode ?? 'eq'
          if (mode === 'min' && Number(own) < Number(value)) return false
          if (mode === 'max' && Number(own) > Number(value)) return false
          if (mode === 'eq' && own !== value) return false
        }
        return true
      })
      const sort = String(data.get('sort') ?? 'rank')
      const key = (item: HTMLElement) =>
        sort === 'price'
          ? Number(item.dataset.price ?? Infinity)
          : sort === 'rating'
            ? -Number(item.dataset.rating ?? -1)
            : Number(item.dataset.rank)
      for (const item of [...items].sort((a, b) => key(a) - key(b))) {
        item.hidden = !visible.includes(item)
        list.append(item)
      }
      if (status) {
        status.textContent =
          visible.length === 0
            ? (status.dataset.empty ?? '')
            : (
                (visible.length === 1 ? status.dataset.templateOne : status.dataset.template) ?? ''
              ).replace('{count}', String(visible.length))
      }
    }
    form.addEventListener('change', apply)
    // Tri dans la barre au-dessus de la liste, rattaché au formulaire par l'attribut form.
    for (const field of document.querySelectorAll(`[form="${form.id}"]`)) {
      field.addEventListener('change', apply)
    }
    form.addEventListener('reset', () => requestAnimationFrame(apply))
  }
}
