// Blocks raw article-source access from every agent except `source-reader`, so
// source material only enters the drafting session through digests and the
// subagent's bounded answers. Guards non-digest files under sources/ and every
// location listed in sources/manifest.md (local paths and URLs). Throwing from
// execute.before fails just that tool call, with the message shown to the model.
// See the `source-research` skill.

import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, relative, resolve } from "node:path"

const READER = "source-reader"
const OPEN_IN_SOURCES = /^(manifest\.md|[^/]+\.digest\.md)$/
const SOURCES_REF = /(?:^|[\s'"=/])sources\/([^\s'"`|;&)<>]+)/g

const expandHome = (p: string) => (p === "~" || p.startsWith("~/") ? join(homedir(), p.slice(1)) : p)
const isUrl = (s: string) => /^https?:\/\//i.test(s)

function normalizeUrl(u: string): string {
  try {
    const url = new URL(u)
    url.hash = ""
    return url.toString().replace(/\/$/, "")
  } catch {
    return u
  }
}

function manifestLocations(root: string): string[] {
  let text: string
  try {
    text = readFileSync(join(root, "sources", "manifest.md"), "utf8")
  } catch {
    return []
  }
  const locations: string[] = []
  for (const line of text.split("\n")) {
    const cells = line.split("|").map((c) => c.trim())
    if (cells.length < 4 || !/^S\d+$/.test(cells[1])) continue
    const location = cells[2].replace(/^[`<]|[`>]$/g, "")
    if (location) locations.push(location)
  }
  return locations
}

function blockedReason(tool: string, input: Record<string, unknown>, root: string): string | undefined {
  const sourcesDir = join(root, "sources")
  const locations = manifestLocations(root)
  const urls = locations.filter(isUrl).map(normalizeUrl)
  const paths = locations.filter((l) => !isUrl(l)).map((l) => resolve(root, expandHome(l)))

  const rawPath = (p: string, wholeDir: boolean) => {
    const abs = resolve(root, expandHome(p))
    const rel = relative(sourcesDir, abs)
    if (!rel.startsWith("..") && !isAbsolute(rel)) return rel === "" ? wholeDir : !OPEN_IN_SOURCES.test(rel)
    return paths.some((s) => abs === s || abs.startsWith(s + "/"))
  }

  const mentionsSource = (text: string) =>
    locations.some((l) => text.includes(l)) ||
    paths.some((p) => text.includes(p)) ||
    urls.some((u) => text.includes(u)) ||
    [...text.matchAll(SOURCES_REF)].some((m) => !OPEN_IN_SOURCES.test(m[1]))

  const pathArgs = [input.path, input.filePath, input.file_path].filter((v): v is string => typeof v === "string")

  switch (tool) {
    case "read":
      return pathArgs.find((p) => rawPath(p, false))
    case "grep":
      return pathArgs.find((p) => rawPath(p, true))
    case "webfetch": {
      const url = typeof input.url === "string" ? input.url : ""
      return urls.includes(normalizeUrl(url)) ? url : undefined
    }
    case "shell":
    case "bash": {
      const command = typeof input.command === "string" ? input.command : ""
      return mentionsSource(command) ? "a source location in this command" : undefined
    }
    case "execute": {
      const code = typeof input.code === "string" ? input.code : ""
      return mentionsSource(code) ? "a source location in this code" : undefined
    }
  }
}

export default {
  id: "codetango.source-guard",
  async setup(ctx: any) {
    const root: string = ctx.location.directory
    await ctx.tool.hook("execute.before", (event: any) => {
      if (event.agent === READER) return
      const input = event.input && typeof event.input === "object" ? (event.input as Record<string, unknown>) : {}
      const reason = blockedReason(String(event.tool).toLowerCase(), input, root)
      if (!reason) return
      throw new Error(
        `source-guard: blocked raw source access (${reason}). Raw sources are read only by the ` +
          "`source-reader` subagent. Read the digest in sources/S<n>.digest.md, or dispatch " +
          "source-reader with a focused question (see the `source-research` skill).",
      )
    })
  },
}
