/** Adresse d'un fichier servi, suivie de son empreinte de contenu quand elle est connue. */
export function versioned(src: string, version: string): string {
  return version ? `${src}?v=${version}` : src
}
