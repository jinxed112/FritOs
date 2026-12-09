// Reconnexion automatique des appareils du magasin (bornes, caisses, écrans cuisine).
//
// Quand la session d'un appareil a été fermée, il faut normalement retaper un e-mail
// et un mot de passe sur l'appareil lui-même. Cette reconnexion lui rend une session
// sans rien taper, à deux conditions : il se présente depuis une adresse IP de
// confiance (la connexion du magasin) et la fenêtre de temps est encore ouverte.
//
// Éteinte par défaut : rien ne se passe tant que les trois variables ne sont pas définies.
//   DEVICE_RECONNECT_IPS    adresses IP publiques de confiance, séparées par des virgules
//   DEVICE_RECONNECT_UNTIL  fin de la fenêtre, date ISO 8601 ; passé cette date, plus rien
//   DEVICE_RECONNECT_EMAIL  compte rendu aux appareils (un compte d'appareil, jamais un admin)
//
// Ce fichier tourne dans le middleware (Edge) : pas d'import de next/headers ici.

const PAGES_APPAREIL = ['/kiosk', '/device', '/counter', '/caisse-mobile', '/kitchen', '/api']

export function ipDuClient(headers: Headers): string | null {
  // Vercel écrit lui-même ces en-têtes : le client ne peut pas les falsifier.
  const ip = headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0]
  return ip?.trim() || null
}

export function reconnexionOuverte(ip: string | null): boolean {
  const ips = (process.env.DEVICE_RECONNECT_IPS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const fin = Date.parse(process.env.DEVICE_RECONNECT_UNTIL ?? '')
  if (!ips.length || !process.env.DEVICE_RECONNECT_EMAIL || !Number.isFinite(fin)) return false
  if (Date.now() > fin) return false
  return !!ip && ips.includes(ip)
}

// Pages et routes utilisées par les appareils. Le back-office (/admin) n'est jamais concerné.
export function cheminAppareil(pathname: string): boolean {
  return PAGES_APPAREIL.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

// Ouvre une session du compte des appareils sur le client fourni (lié aux cookies de la
// requête). Un lien de connexion à usage unique est créé côté serveur puis consommé
// aussitôt : aucun mot de passe ne circule, aucun e-mail n'est envoyé.
export async function ouvrirSessionAppareil(supabase: any): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
  const email = process.env.DEVICE_RECONNECT_EMAIL
  if (!url || !cle || !email) return false
  try {
    const r = await fetch(`${url}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: { apikey: cle, Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'magiclink', email }),
      cache: 'no-store',
    })
    if (!r.ok) {
      console.error('Reconnexion appareil : lien refusé', r.status)
      return false
    }
    const lien = await r.json()
    if (!lien?.hashed_token) return false
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: lien.hashed_token,
      type: 'magiclink',
    })
    if (error || !data?.session) {
      console.error('Reconnexion appareil : session refusée', error?.message)
      return false
    }
    console.log('Reconnexion appareil : session rendue')
    return true
  } catch (e) {
    console.error('Reconnexion appareil :', e)
    return false
  }
}

// Borne retrouvée par son code, au format du cookie posé par /api/device-auth.
export async function borneParCode(code: string): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !cle) return null
  try {
    const q =
      'select=id,device_code,name,device_type,viva_terminal_id,establishment_id' +
      `&device_code=eq.${encodeURIComponent(code)}&device_type=eq.kiosk&is_active=eq.true&limit=1`
    const r = await fetch(`${url}/rest/v1/devices?${q}`, {
      headers: { apikey: cle, Authorization: `Bearer ${cle}` },
      cache: 'no-store',
    })
    if (!r.ok) return null
    const [d] = await r.json()
    if (!d) return null
    return JSON.stringify({
      id: d.id,
      code: d.device_code,
      name: d.name,
      type: d.device_type,
      vivaTerminalId: d.viva_terminal_id,
      establishmentId: d.establishment_id,
    })
  } catch {
    return null
  }
}
