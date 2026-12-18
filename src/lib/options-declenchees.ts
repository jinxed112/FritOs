/**
 * Groupes d'options déclenchés (ex. « FRITE supplément » → choix de la sauce).
 *
 * Quand on quitte une étape, les groupes que ses choix déclenchent sont
 * insérés juste après, et ceux qu'ils ne déclenchent plus (changement d'avis)
 * sont retirés avec leurs choix. MAIS un groupe qui fait déjà partie des
 * étapes normales du produit ne doit jamais être retiré : « Sauce gratuites »
 * est à la fois l'étape sauce d'un hamburger et le groupe déclenché par la
 * frite en accompagnement. Sans cette garde, passer l'étape Accompagnement
 * sans frite effaçait la sauce du burger (caisse, du 24/09 au 05/10/2026 :
 * 7 hamburgers/pains sur 49 avec sauce, contre 142 sur 152 avant).
 */

type Item = { id: string; triggers_option_group_id: string | null }
type Groupe = { id: string; option_group_items: Item[] }
type Choix = { item_id: string }

/** Groupes déclenchés par les choix faits dans `groupe`. */
export function groupesDeclenches(groupe: Groupe, choix: Choix[]): string[] {
  return groupe.option_group_items
    .filter(i => i.triggers_option_group_id && choix.some(o => o.item_id === i.id))
    .map(i => i.triggers_option_group_id as string)
}

/**
 * Groupes à retirer en quittant `groupe` : ceux qu'il peut déclencher, qu'il
 * ne déclenche pas, et qui ne sont pas des étapes de base du produit.
 */
export function groupesARetirer(groupe: Groupe, choix: Choix[], groupesDeBase: string[]): string[] {
  const declenches = groupesDeclenches(groupe, choix)
  return groupe.option_group_items
    .map(i => i.triggers_option_group_id)
    .filter((id): id is string => !!id && !declenches.includes(id) && !groupesDeBase.includes(id))
}

type GroupeAffichable = Groupe & { name: string; min_selections: number }

/**
 * Borne « un seul écran » : liste des sections à afficher, dans l'ordre.
 * Les groupes de base gardent leur place ; chaque groupe déclenché par un choix
 * s'insère juste sous celui qui le déclenche (récursif : une boisson peut
 * déclencher une sauce). Une section n'apparaît qu'une fois.
 */
export function groupesVisibles<G extends Groupe>(base: G[], tous: G[], choix: Choix[]): G[] {
  const idsBase = new Set(base.map(g => g.id))
  const vus = new Set<string>()
  const res: G[] = []
  const ajouter = (g: G) => {
    if (vus.has(g.id)) return
    vus.add(g.id)
    res.push(g)
    for (const id of groupesDeclenches(g, choix)) {
      if (idsBase.has(id)) continue // reste à sa place de base
      const t = tous.find(x => x.id === id)
      if (t && t.option_group_items.length > 0) ajouter(t)
    }
  }
  base.forEach(ajouter)
  return res
}

/**
 * Retire des choix ceux dont le groupe n'est plus visible (option décochée qui
 * le déclenchait), en cascade jusqu'à stabilité.
 */
export function nettoyerChoix<G extends Groupe, C extends Choix & { option_group_id: string }>(
  base: G[], tous: G[], choix: C[]
): C[] {
  let courant = choix
  for (let i = 0; i < 10; i++) {
    const visibles = new Set(groupesVisibles(base, tous, courant).map(g => g.id))
    const suivant = courant.filter(c => visibles.has(c.option_group_id))
    if (suivant.length === courant.length) return suivant
    courant = suivant
  }
  return courant
}

/** Groupes visibles dont le minimum de choix n'est pas atteint. */
export function groupesManquants<G extends GroupeAffichable>(visibles: G[], choix: { option_group_id: string }[]): G[] {
  return visibles.filter(g => choix.filter(c => c.option_group_id === g.id).length < g.min_selections)
}

/** Libellé affiché à la borne uniquement (le nom en base ne change pas). */
export function libelleGroupe(nom: string): string {
  return nom.trim().toLowerCase() === 'menu' ? 'Avec quoi ?' : nom
}
