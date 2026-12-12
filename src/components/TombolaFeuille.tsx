'use client'

// Feuille « Billet de tombola » de la caisse mobile (12/12/2026) :
// 1. la grille des 50 cases (vendues grisées avec le prénom), on touche les numéros ;
// 2. le nom et le téléphone de l'acheteur ;
// 3. « Ajouter au panier » : l'encaissement reste celui de la caisse.

import { useEffect, useState } from 'react'
import { NB_CASES_TOMBOLA, LOT_TOMBOLA, type BilletTombola, type CaseVendue } from '@/lib/tombola'

const eur = (n: number) => `${(n || 0).toFixed(2).replace('.', ',')} €`

export function chargerCasesVendues(establishmentId: string): Promise<CaseVendue[]> {
  return fetch(`/api/tombola?establishmentId=${establishmentId}`, { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(d => (d.cases || []) as CaseVendue[])
}

export default function TombolaFeuille({
  establishmentId, prixCase, dansLePanier, onAjouter, onFermer,
}: {
  establishmentId: string
  prixCase: number
  dansLePanier: number[]
  onAjouter: (billet: BilletTombola) => void
  onFermer: () => void
}) {
  const [vendues, setVendues] = useState<CaseVendue[] | null>(null)
  const [erreur, setErreur] = useState(false)
  const [choisis, setChoisis] = useState<number[]>([])
  const [etape, setEtape] = useState<'grille' | 'client'>('grille')
  const [nom, setNom] = useState('')
  const [telephone, setTelephone] = useState('')

  useEffect(() => {
    chargerCasesVendues(establishmentId).then(setVendues).catch(() => setErreur(true))
  }, [establishmentId])

  const prises = new Map<number, string>()
  vendues?.forEach(c => prises.set(c.numero, c.nom))
  dansLePanier.forEach(n => { if (!prises.has(n)) prises.set(n, 'panier') })
  const libres = NB_CASES_TOMBOLA - prises.size

  function basculer(n: number) {
    if (prises.has(n)) return
    setChoisis(c => (c.includes(n) ? c.filter(x => x !== n) : [...c, n].sort((a, b) => a - b)))
  }

  const telOk = telephone.replace(/\D/g, '').length >= 9
  const peutAjouter = choisis.length > 0 && nom.trim().length >= 2 && telOk

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center sm:justify-center" onClick={onFermer}>
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 pb-8 max-h-[94dvh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {etape === 'grille' ? (
          <>
            <p className="text-sm text-gray-500">Billet de tombola · {LOT_TOMBOLA} · {libres} cases libres</p>
            <h2 className="text-2xl font-bold mb-2">Choisis les numéros</h2>
            <div className="flex gap-4 text-xs text-gray-500 mb-3">
              <span><i className="inline-block w-3 h-3 rounded border-2 border-gray-300 mr-1 align-[-2px]" />libre</span>
              <span><i className="inline-block w-3 h-3 rounded bg-orange-500 mr-1 align-[-2px]" />choisi</span>
              <span><i className="inline-block w-3 h-3 rounded bg-gray-300 mr-1 align-[-2px]" />déjà pris</span>
            </div>
            {erreur && <p className="text-red-600 mb-3">Impossible de lire les cases vendues. Vérifie la connexion et rouvre le billet.</p>}
            {!vendues && !erreur && <p className="text-gray-400 text-center py-10">Chargement de la grille…</p>}
            {vendues && (
              <div className="grid grid-cols-5 gap-1.5 mb-3">
                {Array.from({ length: NB_CASES_TOMBOLA }, (_, i) => i + 1).map(n => {
                  const prise = prises.get(n)
                  const on = choisis.includes(n)
                  return (
                    <button key={n} onClick={() => basculer(n)} disabled={!!prise}
                      className={`h-12 rounded-xl border-2 flex flex-col items-center justify-center leading-none ${
                        prise ? 'bg-gray-200 border-gray-200 text-gray-400'
                          : on ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-gray-200'}`}>
                      <span className="font-bold text-lg">{n}</span>
                      <span className="text-[9px] h-2.5 truncate max-w-full px-0.5">{prise === 'panier' ? 'panier' : prise ? prise.split(' ')[0] : on ? '✓' : ''}</span>
                    </button>
                  )
                })}
              </div>
            )}
            <div className="flex items-center gap-2 my-3">
              <span>{choisis.length} case{choisis.length > 1 ? 's' : ''}{choisis.length > 0 && <> : <b>{choisis.join(' · ')}</b></>}</span>
              <span className="ml-auto text-xl font-black text-orange-500">{eur(choisis.length * prixCase)}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={onFermer} className="flex-1 bg-gray-100 rounded-2xl py-4 font-bold text-lg">Annuler</button>
              <button onClick={() => setEtape('client')} disabled={choisis.length === 0}
                className="flex-[2] bg-orange-500 text-white rounded-2xl py-4 font-bold text-lg disabled:opacity-40">Suivant</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-gray-500">Billet de tombola · {choisis.length} case{choisis.length > 1 ? 's' : ''} ({choisis.join(' · ')})</p>
            <h2 className="text-2xl font-bold mb-3">À qui sont ces cases ?</h2>
            <label className="block font-semibold text-sm mb-1">Nom</label>
            <input value={nom} onChange={e => setNom(e.target.value)} autoComplete="off" placeholder="Prénom et nom"
              className="w-full border-2 border-gray-200 focus:border-orange-500 outline-none rounded-2xl px-4 py-3 text-lg mb-3" />
            <label className="block font-semibold text-sm mb-1">Téléphone</label>
            <input value={telephone} onChange={e => setTelephone(e.target.value)} inputMode="tel" autoComplete="off" placeholder="04xx xx xx xx"
              className="w-full border-2 border-gray-200 focus:border-orange-500 outline-none rounded-2xl px-4 py-3 text-lg" />
            <p className="text-xs text-gray-500 my-3">Le numéro sert à prévenir le gagnant, rien d&apos;autre.</p>
            <div className="flex gap-2">
              <button onClick={() => setEtape('grille')} className="flex-1 bg-gray-100 rounded-2xl py-4 font-bold text-lg">Retour</button>
              <button disabled={!peutAjouter}
                onClick={() => onAjouter({ numeros: choisis, nom: nom.trim(), telephone: telephone.trim() })}
                className="flex-[2] bg-orange-500 text-white rounded-2xl py-4 font-bold text-lg disabled:opacity-40">
                Ajouter au panier · {eur(choisis.length * prixCase)}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
