import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import "./workspace.css"
import { AppShell } from "@/components/app-shell"
import { ThemeProvider } from "@/components/theme-provider"
import { BrandProvider } from "@/components/brand-provider"
import { LanguageProvider } from "@/contexts/language-context"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Tennis & Padel Scoreboard",
  description: "Отслеживайте счет в реальном времени",
    generator: 'v0.dev'
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="uk" suppressHydrationWarning>
      <body className={`${inter.className} bg-[#f3f5f7]`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <BrandProvider>
            <LanguageProvider><AppShell>{children}</AppShell></LanguageProvider>
          </BrandProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
