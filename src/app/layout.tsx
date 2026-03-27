import './globals.css'

export const metadata = {
  title: 'Context Engineering Tutorial',
  description: 'Learn about context engineering through interactive sonnet generation',
}

export default function RootLayout({
  children,
}: {
  children: any
}) {
  return (
    <html lang="en">
      <body className="bg-black text-white font-garamond">{children}</body>
    </html>
  )
}
