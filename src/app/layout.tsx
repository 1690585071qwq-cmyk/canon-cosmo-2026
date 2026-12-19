import type { Metadata } from "next"
import "@fontsource-variable/dm-sans"
import "@fontsource-variable/newsreader"
import "./globals.css"
export const metadata: Metadata = {
  title: "Canon · Check a class announcement",
  description:
    "Which parts of this repost still apply to your section? Compare the time, room and materials against confirmed course updates.",
}
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
