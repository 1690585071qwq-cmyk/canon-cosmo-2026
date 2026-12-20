// Package the same client components without a server. No environment files are read.
import { build } from "esbuild"
import { readFile, writeFile, copyFile, mkdir } from "node:fs/promises"
import path from "node:path"
const dir = "out/offline"
await mkdir(dir, { recursive: true })
const asData = async (file, mime) =>
  "data:" + mime + ";base64," + (await readFile(file)).toString("base64")
const icon = await asData("src/app/icon.svg", "image/svg+xml")
const captions = await asData("public/captions.vtt", "text/vtt")
const cover = await asData("public/cover.jpg", "image/jpeg")
const sectionSwitch = await asData("public/lab/switch.mp4", "video/mp4")
const labAssets = new Map()
for (const name of [
  "student-stage",
  "m6-review",
  "restored-result",
  "old-pin",
  "hold",
  "decided",
  "pin-source",
  "pin-latest",
]) {
  const asset = "/lab/" + name + ".webp"
  labAssets.set(asset, await asData("public" + asset, "image/webp"))
}
const routes = {
  "/lab": "#lab",
  "/": "#sandbox",
  "/study": "#study",
  "/study/review": "#review",
  "/study/maintain": "#maintain",
  "/demo": "#demo",
  "/proof": "#proof",
  "/canon.mp4": "canon.mp4",
  "/captions.vtt": "captions.vtt",
}
const client = [
  'import "@fontsource-variable/dm-sans"',
  'import "@fontsource-variable/newsreader"',
  'import "./src/app/globals.css"',
  'import { createRoot } from "react-dom/client"',
  'import Sandbox from "./src/app/page"',
  'import Proof from "./src/app/proof/page"',
  'import Film from "./src/app/demo/page"',
  'import Lab from "./src/app/lab/page"',
  'import Study from "./src/app/study/page"',
  'import Maintain from "./src/app/study/maintain/page"',
  'import Review from "./src/app/study/review/page"',
  'const root = createRoot(document.getElementById("app"))',
  'const pages = new Map([["#lab",Lab],["#demo",Film],["#proof",Proof],["#study",Study],["#maintain",Maintain],["#review",Review]])',
  "function openPage(){ const Page=pages.get(location.hash)||Sandbox; root.render(<Page/>); window.scrollTo(0,0) }",
  'window.addEventListener("hashchange",openPage)',
  "openPage()",
].join("\n")

const result = await build({
  stdin: { contents: client, resolveDir: process.cwd(), loader: "tsx", sourcefile: "standalone.tsx" },
  bundle: true,
  write: false,
  outdir: dir,
  platform: "browser",
  target: "es2022",
  format: "iife",
  jsx: "automatic",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
  legalComments: "inline",
  metafile: true,
  plugins: [
    {
      name: "local-navigation",
      setup(b) {
        b.onLoad({ filter: /\.tsx$/ }, async ({ path: file }) => {
          const original = await readFile(file, "utf8")
          const contents = original
            .replace(/"\/lab\/[\w-]+\.webp"/g, (path) => {
              const data = labAssets.get(path.slice(1, -1))
              if (!data) throw Error("Unlisted capture")
              return JSON.stringify(data)
            })
            .replace(/href="(\/[^"]*)"/g, (_, url) => {
              if (!Object.hasOwn(routes, url)) throw Error("Unmapped offline route " + url)
              return 'href="' + routes[url] + '"'
            })
            .replace('poster="/cover.jpg"', 'poster="' + cover + '"')
            .replace('src="/lab/switch.mp4"', 'src="' + sectionSwitch + '"')
            .replace('src="/canon.mp4"', 'src="canon.mp4"')
            .replace('src="/captions.vtt"', 'src="' + captions + '"')
          return { contents, loader: "tsx", resolveDir: path.dirname(file) }
        })
      },
    },
  ],
})
const vendors = [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "@fontsource-variable/dm-sans",
  "@fontsource-variable/newsreader",
]
for (const input of Object.keys(result.metafile.inputs)) {
  if (
    input === "standalone.tsx" ||
    /^src\/(web|demo|core|app|extract|study)\//.test(input) ||
    input === "tests/fixtures/expected.ts" ||
    input === "tests/fixtures/notices.ts" ||
    input === "src/extract.ts"
  )
    continue
  if (!vendors.some((v) => input.startsWith("node_modules/" + v + "/")))
    throw Error("Unexpected offline dependency " + input)
}
const thirdParty = (
  await Promise.all(
    vendors.map(async (v) => v + "\n\n" + (await readFile("node_modules/" + v + "/LICENSE", "utf8"))),
  )
).join("\n\n")
const code = (extension) => result.outputFiles.find((f) => f.path.endsWith(extension)).text
const policy =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src 'self' file: data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"
const html = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>Canon · Offline class check</title><link rel="icon" href="' + icon + '">',
  "<style>" + code(".css").replace(/<\/style/gi, "<\\/style") + "</style></head>",
  '<body><div id="app"></div><noscript>Enable JavaScript to try Canon offline.</noscript>',
  '<template id="third-party-licenses"><pre>' +
    thirdParty.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") +
    "</pre></template>",
  "<script>" + code(".js").replace(/<\/script/gi, "<\\/script") + "</script></body></html>",
].join("\n")
await writeFile(dir + "/Canon.html", html)
await writeFile(dir + "/LICENSES.txt", thirdParty)
for (const name of ["canon.mp4", "captions.vtt"]) await copyFile("public/" + name, dir + "/" + name)
console.log("Open " + dir + "/Canon.html. Keep canon.mp4 and captions.vtt beside it.")
