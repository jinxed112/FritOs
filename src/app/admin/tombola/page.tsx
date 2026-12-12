'use client'

// Back-office · Tombola (12/12/2026) : la grille en direct, la liste des acheteurs,
// le tirage au sort parmi les cases vendues et l'impression de la grille remplie.

import { useCallback, useEffect, useState } from 'react'
import { useCurrentEstablishment } from '@/lib/establishment/client'
import { NB_CASES_TOMBOLA, LOT_TOMBOLA, type CaseVendue } from '@/lib/tombola'

type Produit = { id: string; name: string; price: number; is_active: boolean }

const eur = (n: number) => `${(n || 0).toFixed(2).replace('.', ',')} €`
const heure = (iso: string) => new Date(iso).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const PAIEMENT: Record<string, string> = { cash: 'Espèces', card: 'Carte', online: 'En ligne' }

export default function TombolaPage() {
  const { establishment } = useCurrentEstablishment()
  const establishmentId = establishment?.id
  const [produits, setProduits] = useState<Produit[]>([])
  const [cases, setCases] = useState<CaseVendue[]>([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [gagnant, setGagnant] = useState<{ c: CaseVendue; a: string } | null>(null)

  const charger = useCallback(async () => {
    if (!establishmentId) return
    try {
      const r = await fetch(`/api/tombola?establishmentId=${establishmentId}`, { cache: 'no-store' })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = await r.json()
      setProduits(d.produits || [])
      setCases(d.cases || [])
      setErreur('')
    } catch {
      setErreur('Lecture impossible. Réessaie dans un instant.')
    } finally {
      setChargement(false)
    }
  }, [establishmentId])

  useEffect(() => {
    charger()
    const t = setInterval(charger, 15000)
    return () => clearInterval(t)
  }, [charger])

  const parNumero = new Map(cases.map(c => [c.numero, c]))
  const prix = produits[0]?.price ?? 1
  const encaisse = cases.length * prix

  function tirer() {
    if (cases.length === 0) return
    const a = new Uint32Array(1)
    crypto.getRandomValues(a)
    const c = cases[a[0] % cases.length]
    setGagnant({ c, a: new Date().toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' }) })
  }

  if (!establishmentId || chargement) return <div className="p-6 text-gray-500">Chargement…</div>

  return (
    <div className="p-6 max-w-7xl">
      <style>{`@media print { aside, nav, .no-print { display: none !important } main { margin: 0 !important; padding: 0 !important } }`}</style>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">🎟️ Tombola · {establishment?.name}</h1>
          <p className="text-gray-500">À gagner : {LOT_TOMBOLA} · {eur(prix)} la case · {NB_CASES_TOMBOLA} cases</p>
        </div>
        <div className="flex gap-2 no-print">
          <button onClick={charger} className="px-4 py-2 rounded-xl bg-gray-100 font-semibold">Actualiser</button>
          <button onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-gray-100 font-semibold">Imprimer la grille remplie</button>
        </div>
      </div>

      {erreur && <p className="mb-4 text-red-600">{erreur}</p>}
      {produits.length === 0 && (
        <div className="mb-6 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50 p-5">
          <p className="font-bold">Aucun article « Billet de tombola » sur ce site.</p>
          <p className="text-gray-600">Crée-le dans Produits : nom contenant « tombola », prix d&apos;une case, TVA 0 %. Il apparaît ensuite sur la caisse et cette page se remplit à chaque vente.</p>
        </div>
      )}

      <div className="grid lg:grid-cols-[560px_1fr] gap-8">
        <div>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-gray-50 rounded-xl p-3"><p className="text-2xl font-bold">{cases.length}</p><p className="text-sm text-gray-500">cases vendues</p></div>
            <div className="bg-gray-50 rounded-xl p-3"><p className="text-2xl font-bold">{eur(encaisse)}</p><p className="text-sm text-gray-500">encaissés</p></div>
            <div className="bg-gray-50 rounded-xl p-3"><p className="text-2xl font-bold">{NB_CASES_TOMBOLA - cases.length}</p><p className="text-sm text-gray-500">libres</p></div>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: NB_CASES_TOMBOLA }, (_, i) => i + 1).map(n => {
              const c = parNumero.get(n)
              const g = gagnant?.c.numero === n
              return (
                <div key={n} className={`h-16 rounded-xl border-2 flex flex-col items-center justify-center leading-tight ${g ? 'bg-orange-500 border-orange-500 text-white' : c ? 'bg-gray-100 border-gray-200' : 'bg-white border-gray-200'}`}>
                  <span className="font-bold text-lg">{n}</span>
                  <span className={`text-[10px] truncate max-w-full px-1 ${g ? '' : 'text-gray-500'}`}>{c?.nom || ''}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div>
          <div className="no-print mb-6 rounded-2xl bg-slate-900 text-white p-5">
            <button onClick={tirer} disabled={cases.length === 0}
              className="px-5 py-3 rounded-xl bg-orange-500 font-bold text-lg disabled:opacity-40">🎲 Tirer le gagnant au sort</button>
            <p className="text-slate-300 text-sm mt-2">Tire un numéro au hasard parmi les {cases.length} cases vendues. Chaque clic refait un tirage : ne clique qu&apos;une fois, devant témoins.</p>
            {gagnant && (
              <div className="mt-4 rounded-xl bg-white text-slate-900 p-4">
                <p className="text-sm text-gray-500">Tiré le {gagnant.a}</p>
                <p className="text-3xl font-black text-orange-500">Case {gagnant.c.numero}</p>
                <p className="text-xl font-bold">{gagnant.c.nom}</p>
                <p className="text-lg">{gagnant.c.telephone}</p>
              </div>
            )}
          </div>

          <table className="w-full text-sm">
            <thead><tr className="text-left text-gray-500 border-b">
              <th className="py-2 pr-2">N°</th><th className="pr-2">Nom</th><th className="pr-2">Téléphone</th><th className="pr-2">Heure</th><th className="pr-2">Paiement</th><th>Commande</th>
            </tr></thead>
            <tbody>
              {cases.map(c => (
                <tr key={c.numero} className="border-b border-gray-100">
                  <td className="py-2 pr-2 font-bold">{c.numero}</td>
                  <td className="pr-2">{c.nom}</td>
                  <td className="pr-2">{c.telephone}</td>
                  <td className="pr-2">{heure(c.heure)}</td>
                  <td className="pr-2">{PAIEMENT[c.paiement || ''] || c.paiement}</td>
                  <td>{c.commande ? `#${c.commande}` : ''}</td>
                </tr>
              ))}
              {cases.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-gray-400">Aucune case vendue pour l&apos;instant</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
