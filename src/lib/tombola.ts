// Tombola vendue à la caisse (12/12/2026, demande de Michele pour le chalet de Noël).
//
// Aucune table dédiée : un billet est une ligne de commande ordinaire du produit
// « Billet de tombola ». Les cases choisies, le nom et le téléphone de l'acheteur
// sont rangés dans order_items.notes, en JSON : {"tombola":{"numeros":[5,17],"nom":"…","telephone":"…"}}.
// Une case est prise dès que sa commande est payée et non annulée.

export const NB_CASES_TOMBOLA = 50
export const LOT_TOMBOLA = 'un bon de 50 €'

export type BilletTombola = { numeros: number[]; nom: string; telephone: string }

/** Le produit est un billet de tombola (reconnu à son nom). */
export function estProduitTombola(nom: string | null | undefined): boolean {
  return !!nom && /tombola/i.test(nom)
}

export function noteTombola(billet: BilletTombola): string {
  return JSON.stringify({ tombola: billet })
}

export function lireNoteTombola(note: string | null | undefined): BilletTombola | null {
  if (!note) return null
  try {
    const lu = JSON.parse(note)
    const t = lu?.tombola
    if (!t || !Array.isArray(t.numeros)) return null
    const numeros = t.numeros.map(Number).filter((n: number) => Number.isInteger(n) && n >= 1 && n <= NB_CASES_TOMBOLA)
    return { numeros, nom: String(t.nom ?? ''), telephone: String(t.telephone ?? '') }
  } catch {
    return null
  }
}

/** Case vendue, telle que la renvoie /api/tombola. */
export type CaseVendue = {
  numero: number
  nom: string
  telephone: string | null
  heure: string
  paiement: string | null
  commande: string | null
}

/** Prénom + initiale, pour l'écran de la caisse. */
export function nomCourt(nom: string): string {
  const parts = nom.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
}
