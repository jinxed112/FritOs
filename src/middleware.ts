import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  borneParCode,
  cheminAppareil,
  ipDuClient,
  ouvrirSessionAppareil,
  reconnexionOuverte,
} from '@/lib/auth/reconnexion'

const DEVICE_COOKIE_NAME = 'selected_device'

export async function middleware(request: NextRequest) {
  // L'ancienne page de commande publique de la caisse (/order/<site>) n'a jamais
  // reçu une seule commande : la commande en ligne passe par mdjambo.be. Sa route
  // POST /api/orders est désormais réservée au personnel, donc on envoie le
  // visiteur au bon endroit plutôt que sur une page qui ne peut plus commander.
  const anciennePage = request.nextUrl.pathname.match(/^\/order\/([a-z0-9-]+)\/?$/)
  if (anciennePage && anciennePage[1] !== 'confirmation') {
    const site = ['boussu', 'jurbise'].includes(anciennePage[1]) ? anciennePage[1] : ''
    return NextResponse.redirect(`https://mdjambo.be/${site}`, 302)
  }

  // Chaque cookie écrit pendant le traitement est posé tout de suite sur la requête
  // (la suite du traitement et la route appelée le lisent) puis rejoué sur la réponse
  // finale. Une session tient souvent sur plusieurs cookies : il faut les renvoyer tous.
  const ecritures: { name: string; value: string; options: CookieOptions }[] = []

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options })
          ecritures.push({ name, value, options })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: '', ...options })
          ecritures.push({ name, value: '', options })
        },
      },
    }
  )

  const finir = (reponse: NextResponse) => {
    for (const e of ecritures) reponse.cookies.set({ name: e.name, value: e.value, ...e.options })
    return reponse
  }

  const pathname = request.nextUrl.pathname

  // Reconnexion automatique des appareils du magasin (voir lib/auth/reconnexion.ts).
  // Éteinte tant que ses variables ne sont pas définies.
  if (cheminAppareil(pathname) && reconnexionOuverte(ipDuClient(request.headers))) {
    const { data: { user }, error } = await supabase.auth.getUser()
    // Une panne réseau passagère ne dit rien de la session : on ne la remplace pas pour autant.
    const panneReseau = error?.name === 'AuthRetryableFetchError'
    if (!user && !panneReseau) await ouvrirSessionAppareil(supabase)

    // Borne dont le cookie d'appareil a disparu : on le repose d'après le code de l'adresse.
    const borne = pathname.match(/^\/kiosk\/([A-Za-z0-9_-]+)\/?$/)
    if (borne) {
      let codeActuel: string | null = null
      try {
        codeActuel = JSON.parse(request.cookies.get(DEVICE_COOKIE_NAME)?.value ?? 'null')?.code ?? null
      } catch {
        codeActuel = null
      }
      if (codeActuel !== borne[1]) {
        const appareil = await borneParCode(borne[1])
        if (appareil) {
          const options: CookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 365, // 1 an, comme /api/device-auth
            path: '/',
          }
          request.cookies.set({ name: DEVICE_COOKIE_NAME, value: appareil, ...options })
          ecritures.push({ name: DEVICE_COOKIE_NAME, value: appareil, options })
        }
      }
    }
  }

  // Get session
  const { data: { session } } = await supabase.auth.getSession()

  // Public routes - no auth required
  const publicRoutes = [
    '/admin/login',
    '/kiosk',
    '/kitchen',
    '/order',
    '/',
  ]

  const isPublicRoute = publicRoutes.some(route =>
    pathname === route || pathname.startsWith(route + '/')
  )

  // Protected routes - auth required
  const protectedRoutes = ['/admin', '/counter', '/caisse-mobile']
  const isProtectedRoute = protectedRoutes.some(route =>
    pathname.startsWith(route)
  ) && !pathname.startsWith('/admin/login')

  // Redirect to login if accessing protected route without session
  if (isProtectedRoute && !session) {
    const loginUrl = new URL('/admin/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return finir(NextResponse.redirect(loginUrl))
  }

  // Redirect to admin if already logged in and accessing login page
  if (pathname === '/admin/login' && session) {
    return finir(NextResponse.redirect(new URL('/admin', request.url)))
  }

  return finir(
    NextResponse.next({
      request: {
        headers: request.headers,
      },
    })
  )
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
