---
name: CodeTango Source Research
description: Read when Sam shares a source (URL or file path) for an article, or when drafting needs facts, quotes, or checks from one. Raw sources are read only by the source-reader subagent; this session works from digests.
---

# Source Research

Source material stays out of the drafting session. The `source-reader` subagent is the only agent that opens raw sources. This session works from **digests** and from the subagent's short answers. The `source-guard` plugin blocks raw reads from any other agent, so a direct read fails with an error that points back here.

## Layout

Everything lives in `sources/` at the repo root. It is gitignored and local only. There's one flat folder for the article in progress.

```
sources/
  manifest.md      # registry: ID → location
  S1.digest.md     # written by source-reader
  S2.digest.md
```

`manifest.md` is a table. A source has a digest when `S<n>.digest.md` exists.

```markdown
| ID | Location | Note | Added |
|----|----------|------|-------|
| S1 | https://example.com/article | why Sam shared it | 2026-12-06 |
| S2 | ~/Downloads/paper.pdf | | 2026-12-06 |
```

Locations are URLs or local paths (absolute or `~/`). Remote server locations (`host:/path`) aren't supported yet. Tell Sam that instead of registering them.

## Adding a source

When Sam mentions a source in conversation, follow these steps. If it's unclear whether he means it as a source, ask him.

1. **Register it first.** Append a row to `manifest.md` with the next free ID, creating the file with its header if needed. Registration is what puts the location under the guard, so do it before anything touches the content.
2. **Digest it.** Dispatch `source-reader` with `Digest S<n>: <location>`.
3. **Relay the result.** Give Sam the ID, title, and a two-line summary, or the fetch failure as reported.

## Using sources

- Read `manifest.md` and `S*.digest.md` directly. Plan and outline from the digests.
- For anything beyond a digest, dispatch `source-reader` with a question. Name the source IDs, say what you need, and give a word budget if the default of about 300 words won't fit.

| Need | Question shape |
|---|---|
| Evidence | Find support for, or contradiction of, claim X in S1, S3 |
| Quote | Exact wording about Y in S2, with locator |
| Fact-check | Check this paragraph against S1–S4; flag wrong or unsupported claims |
| Compare | How S1 and S2 differ on Z |
| Detail | Explain S2 §3 in about 200 words |

- Answers cite sources as `[S2 §3]`. Carry those tags through drafts so every claim stays traceable.
- In the published post, sources are ordinary links or references in the prose. A local-file source has no public URL, so ask Sam how to reference it.
