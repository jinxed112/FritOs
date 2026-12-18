/**
 * Borne « un seul écran » :
 *   npx tsx src/lib/__tests__/options-un-ecran.test.ts
 *
 * Config Boussu : Menu = « FRITE supp » (→ sauce frites) ou « MENU » (→ Boisson du menu,
 * dont chaque boisson → sauce frites).
 */
import { groupesVisibles, nettoyerChoix, groupesManquants, libelleGroupe } from '../options-declenchees'

let echecs = 0
function verifie(intitule: string, obtenu: unknown, attendu: unknown) {
  const ok = JSON.stringify(obtenu) === JSON.stringify(attendu)
  if (!ok) { echecs++; console.error(`✗ ${intitule}\n    attendu : ${JSON.stringify(attendu)}\n    obtenu  : ${JSON.stringify(obtenu)}`) }
  else console.log(`✓ ${intitule}`)
}

const g = (id: string, items: [string, string | null][], min = 0) => ({
  id, name: id, min_selections: min,
  option_group_items: items.map(([i, t]) => ({ id: i, triggers_option_group_id: t })),
})
const supp = g('supp', [['bacon', null]])
const crud = g('crud', [['salade', null]])
const menu = g('menu', [['frite', 'sauce'], ['menu4', 'boisson']], 1)
const boisson = g('boisson', [['coca', 'sauce'], ['eau', 'sauce']], 1)
const sauce = g('sauce', [['ketchup', null]], 1)
const base = [supp, crud, menu]
const tous = [supp, crud, menu, boisson, sauce]
const ids = (l: { id: string }[]) => l.map(x => x.id)
const c = (item_id: string, option_group_id: string) => ({ item_id, option_group_id })

verifie('rien de choisi : groupes de base', ids(groupesVisibles(base, tous, [])), ['supp', 'crud', 'menu'])
verifie('frite : sauce sous Menu', ids(groupesVisibles(base, tous, [c('frite', 'menu')])), ['supp', 'crud', 'menu', 'sauce'])
verifie('menu + boisson : boisson puis sauce, sauce une seule fois',
  ids(groupesVisibles(base, tous, [c('menu4', 'menu'), c('coca', 'boisson')])), ['supp', 'crud', 'menu', 'boisson', 'sauce'])
verifie('menu décoché : boisson, sauce et leurs choix retirés',
  nettoyerChoix(base, tous, [c('bacon', 'supp'), c('coca', 'boisson'), c('ketchup', 'sauce')]), [c('bacon', 'supp')])
verifie('on passe de menu à frite : boisson part, sauce reste',
  nettoyerChoix(base, tous, [c('frite', 'menu'), c('coca', 'boisson'), c('ketchup', 'sauce')]), [c('frite', 'menu'), c('ketchup', 'sauce')])
verifie('groupe de base jamais retiré', ids(groupesVisibles([sauce, menu], tous, [])), ['sauce', 'menu'])
verifie('groupe de base déclenché garde sa place', ids(groupesVisibles([menu, sauce], tous, [c('frite', 'menu')])), ['menu', 'sauce'])
verifie('manquants : menu obligatoire', ids(groupesManquants(groupesVisibles(base, tous, []), [])), ['menu'])
verifie('manquants : sauce déclenchée obligatoire', ids(groupesManquants(groupesVisibles(base, tous, [c('frite', 'menu')]), [c('frite', 'menu')])), ['sauce'])
verifie('libellé Menu', libelleGroupe('Menu'), 'Avec quoi ?')
verifie('libellé Boisson du menu inchangé', libelleGroupe('Boisson du menu'), 'Boisson du menu')

if (echecs > 0) { console.error(`${echecs} échec(s)`); process.exit(1) }
console.log('Tout est vert')
