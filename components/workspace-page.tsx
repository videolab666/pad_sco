import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import type { ReactNode } from "react"

export function WorkspacePage({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="workspace-page"><header className="workspace-page-heading"><h1>{title}</h1>{description && <p>{description}</p>}</header>{children}</section>
}

export function WorkspaceCard({ href, title, description, icon }: { href: string; title: string; description?: string; icon?: ReactNode }) {
  return <Link href={href} className="workspace-card">{icon && <span className="workspace-card-icon">{icon}</span>}<div><h2>{title}</h2>{description && <p>{description}</p>}</div><ArrowUpRight size={19} aria-hidden="true" className="workspace-card-arrow" /></Link>
}
