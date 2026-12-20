import type { Metadata } from "next"
import Walk from "./Walk"

export const metadata: Metadata = {
  title: "一条班群置顶 · Canon 独立试用",
  description: "请独立核对一条模拟课程通知，约 3–5 分钟，无需登录。",
  robots: { index: false, follow: false },
}

export default function Page() {
  return <Walk />
}
