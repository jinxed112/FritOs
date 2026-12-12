import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { requireStaff, ADMIN_ROLES } from '@/lib/auth/require-staff'
import { estProduitTombola, lireNoteTombola, nomCourt, type CaseVendue } from '@/lib/tombola'

export const dynamic = 'force-dynamic'

const ROLES_TELEPHONE: readonly string[] = [...ADMIN_ROLES, 'manager']

// GET ?establishmentId=… : les cases déjà vendues de la tombola du site.
// La caisse s'en sert pour griser la grille ; le back-office pour la liste et le tirage.
// Le téléphone et le nom complet ne sortent que pour le back-office.
export async function GET(request: NextRequest) {
  const auth = await requireStaff()
  if (auth.response) return auth.response

  const establishmentId = new URL(request.url).searchParams.get('establishmentId')
  if (!establishmentId || !/^[0-9a-f-]{36}$/i.test(establishmentId)) {
    return NextResponse.json({ error: 'establishmentId requis' }, { status: 400 })
  }

  try {
    const db = createAdminClient()
    const { data: produits, error: e1 } = await db
      .from('products')
      .select('id, name, price, is_active')
      .eq('establishment_id', establishmentId)
      .ilike('name', '%tombola%')
    if (e1) throw e1
    const billets = (produits || []).filter(p => estProduitTombola(p.name))
    if (billets.length === 0) return NextResponse.json({ produits: [], cases: [] })

    const { data: lignes, error: e2 } = await db
      .from('order_items')
      .select('notes, created_at, order:orders!inner(order_number, status, payment_status, payment_method, created_at)')
      .in('product_id', billets.map(p => p.id))
      .eq('order.payment_status', 'paid')
      .neq('order.status', 'cancelled')
    if (e2) throw e2

    const complet = ROLES_TELEPHONE.includes(auth.role || '')
    const cases: CaseVendue[] = []
    for (const l of lignes || []) {
      const billet = lireNoteTombola(l.notes)
      if (!billet) continue
      const o = (Array.isArray(l.order) ? l.order[0] : l.order) as
        { order_number: string | number | null; payment_method: string | null; created_at: string } | null
      for (const numero of billet.numeros) {
        cases.push({
          numero,
          nom: complet ? billet.nom : nomCourt(billet.nom),
          telephone: complet ? billet.telephone : null,
          heure: o?.created_at || l.created_at,
          paiement: o?.payment_method || null,
          commande: o?.order_number != null ? String(o.order_number) : null,
        })
      }
    }
    cases.sort((a, b) => a.numero - b.numero)
    return NextResponse.json({
      produits: billets.map(p => ({ id: p.id, name: p.name, price: p.price, is_active: p.is_active })),
      cases,
    })
  } catch (e) {
    console.error('Erreur lecture tombola:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
