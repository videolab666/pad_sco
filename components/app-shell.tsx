"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { CircleDot, Grid2X2, Users, Trophy, Settings, SlidersHorizontal, History, List, Video, UserRound, LogIn, Ellipsis, ArrowLeft, Home } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { useBrand } from "@/components/brand-provider"
import { uiCopy } from "@/lib/ui-copy"

type Mode = "referee" | "admin" | "player"
type NavItem = { href: string; label: string; icon: typeof List }
const workspaceRoutes = new Set(["/", "/referee", "/dashboard", "/players", "/history", "/results", "/watch", "/settings", "/debug", "/admin", "/admin/broadcast", "/tournaments", "/americano", "/king-of-court", "/leagues", "/new-match", "/join-match", "/me"])

/** Shared navigation only. Public broadcast / kiosk routes must remain frameless. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const { language } = useLanguage()
  const { brand } = useBrand()
  const copy = uiCopy(language)
  const [preferredMode, setPreferredMode] = useState<Mode>("admin")
  const [lastMatch, setLastMatch] = useState<string | null>(null)
  const matchRoute = /^\/match\/([^/]+)$/.exec(pathname)
  const viewer = /^\/match\/[^/]+\/view$/.test(pathname)
  const adminMatch = /^\/admin\/match\/[^/]+$/.test(pathname)
  const framed = workspaceRoutes.has(pathname) || !!matchRoute || viewer || adminMatch
  const forcedMode: Mode | null = matchRoute || ["/referee", "/new-match", "/join-match"].includes(pathname) ? "referee"
    : viewer || ["/me", "/watch", "/results"].includes(pathname) ? "player"
    : pathname === "/dashboard" ? null : "admin"
  const mode = forcedMode ?? preferredMode

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("ui-workspace")
      if (saved === "admin" || saved === "referee" || saved === "player") setPreferredMode(saved)
      setLastMatch(sessionStorage.getItem("ui-current-match"))
    } catch { /* Navigation works without browser storage. */ }
  }, [])
  useEffect(() => {
    if (!matchRoute) return
    setLastMatch(pathname)
    try { sessionStorage.setItem("ui-current-match", pathname) } catch { /* optional shortcut */ }
  }, [pathname])

  useEffect(() => {
    if (!framed || !forcedMode) return
    setPreferredMode(forcedMode)
    try { sessionStorage.setItem("ui-workspace", forcedMode) } catch { /* optional preference */ }
  }, [pathname, forcedMode, framed])

  if (!framed) return <>{children}</>

  const chooseMode = (next: Mode) => {
    setPreferredMode(next)
    try { sessionStorage.setItem("ui-workspace", next) } catch { /* optional preference */ }
    router.push(next === "referee" ? "/referee" : next === "admin" ? "/dashboard" : "/watch")
  }
  const currentHref = matchRoute ? pathname : lastMatch && /^\/match\/[^/]+$/.test(lastMatch) ? lastMatch : "/referee"
  const adminItems: NavItem[] = [
    { href: "/", label: copy.home, icon: Home }, { href: "/dashboard", label: copy.courts, icon: Grid2X2 },
    { href: "/players", label: copy.players, icon: Users }, { href: "/tournaments", label: copy.tournaments, icon: Trophy },
    { href: "/settings", label: copy.settings, icon: Settings }, { href: "/admin", label: copy.tools, icon: SlidersHorizontal },
  ]
  const playerItems: NavItem[] = [
    { href: "/watch", label: copy.join, icon: LogIn }, { href: "/dashboard", label: copy.watch, icon: Video },
    { href: "/results", label: copy.results, icon: Trophy }, { href: "/me", label: copy.records, icon: UserRound },
  ]
  const refereeItems: NavItem[] = matchRoute ? [
    { href: "#score", label: copy.score, icon: CircleDot }, { href: "#history", label: copy.history, icon: History },
    { href: "#actions", label: copy.actions, icon: SlidersHorizontal }, { href: "/referee", label: copy.allMatches, icon: ArrowLeft },
  ] : [
    ...(currentHref !== "/referee" ? [{ href: currentHref, label: copy.currentMatch, icon: CircleDot }] : []), { href: "/referee", label: copy.matches, icon: List },
    { href: "/new-match", label: copy.newMatch, icon: Trophy }, { href: "/join-match", label: copy.join, icon: LogIn },
  ]
  const desktopItems = mode === "admin" ? adminItems : mode === "player" ? playerItems : refereeItems
  const mobileItems = mode === "admin" ? [...adminItems.slice(0, 3), { href: "/admin", label: copy.more, icon: Ellipsis }] : desktopItems
  const isActive = (href: string) => href === pathname || (href === "/admin" && pathname.startsWith("/admin/")) || (href === "/tournaments" && ["/americano", "/leagues", "/king-of-court"].includes(pathname))
  const navLink = (item: NavItem) => {
    const Icon = item.icon
    const props = { className: `workspace-nav-link${isActive(item.href) ? " is-active" : ""}`, "aria-current": isActive(item.href) ? "page" as const : undefined }
    return item.href.startsWith("#")
      ? <a key={item.href} href={item.href} {...props}><Icon size={21} aria-hidden="true" /><span>{item.label}</span></a>
      : <Link key={item.href + item.label} href={item.href} {...props}><Icon size={21} aria-hidden="true" /><span>{item.label}</span></Link>
  }
  // The logo leads home (the password-protected club page); viewers have no
  // access there, so in the player workspace it stays on their start page.
  const homeHref = mode === "player" ? "/watch" : "/"
  const switcher = (id: string) => <div className="workspace-switcher"><label htmlFor={id}>{copy.workspace}</label><select id={id} value={mode} onChange={e => chooseMode(e.target.value as Mode)}><option value="referee">{copy.referee}</option><option value="admin">{copy.admin}</option><option value="player">{copy.player}</option></select></div>

  return (
    <div className={`workspace-shell${matchRoute ? " workspace-shell-match" : ""}${viewer ? " workspace-shell-view" : ""}`}>
      <a className="workspace-skip" href="#workspace-content">{copy.skip}</a>
      <aside className="workspace-sidebar">
        <Link href={homeHref} className="workspace-brand" aria-label={`${brand.clubName} · ${copy.home}`}><span className="workspace-brand-mark"><CircleDot size={25} aria-hidden="true" /></span><span>{brand.clubName}<small>TENNIS & PADEL</small></span></Link>
        {switcher("workspace-desktop")}
        <nav aria-label={copy.navigation}>{desktopItems.map(navLink)}</nav>
        <div className="workspace-sidebar-footer"><CircleDot size={15} aria-hidden="true" />{copy[mode]}</div>
      </aside>
      <div className="workspace-body">
        <header className="workspace-mobile-header"><Link href={homeHref} className="workspace-mobile-brand" aria-label={`${brand.clubName} · ${copy.home}`}><CircleDot size={19} aria-hidden="true" />{brand.clubName}</Link>{switcher("workspace-mobile")}</header>
        <div id="workspace-content" className="workspace-content" tabIndex={-1}>{children}</div>
      </div>
      <nav className="workspace-bottom-nav" style={{ gridTemplateColumns: `repeat(${mobileItems.length}, minmax(0, 1fr))` }} aria-label={`${copy.navigation} · ${copy[mode]}`}>{mobileItems.map(navLink)}</nav>
    </div>
  )
}
