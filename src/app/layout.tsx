import type { Metadata } from "next"
import localFont from "next/font/local"
import { Fraunces, JetBrains_Mono } from "next/font/google"
import "./globals.css"

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
})

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["opsz", "SOFT"],
  display: "swap",
})

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
})

export const metadata: Metadata = {
  title: "GrowLog — Bitácora botánica",
  description: "Diario de cultivo indoor. Una planta, un día, un registro.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className="dark">
      <body
        className={`${geistSans.variable} ${fraunces.variable} ${jetbrains.variable} font-sans antialiased relative`}
      >
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 bg-grain opacity-[0.07] mix-blend-soft-light" />
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 bg-vignette" />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  )
}
