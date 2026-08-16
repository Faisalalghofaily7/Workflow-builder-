# Lane

Type a business process in plain language. Lane parses it into a single structured
spec, draws a swimlane diagram from that spec locally, and drafts a business
requirements document from the same spec — so the picture and the prose cannot
disagree.

Arabic works end to end: Arabic in, Arabic labels in the diagram, and a
right-to-left document.

## How it works

```
process steps ──▶ /api/parse ──▶ spec (JSON) ──┬──▶ Swimlane.tsx  ──▶ SVG diagram
                                               └──▶ /api/draft    ──▶ markdown document
```

The model is only asked to do two things: turn the process into a spec, and write
the document from that spec. The diagram is drawn in the browser from the spec by
`components/Swimlane.tsx` — the model never writes SVG.

## Requirements

- Node.js 20.9+ (Next.js 16)
- An Anthropic API key

## Local setup

```bash
git clone https://github.com/Faisalalghofaily7/Workflow-builder-.git
cd Workflow-builder-
npm install
```

Create `.env.local` in the project root:

```
ANTHROPIC_API_KEY=sk-ant-your-real-key
```

`.env.local` is gitignored — the key stays on your machine. Copy `.env.example`
if you want a starting point.

```bash
npm run dev
```

Open http://localhost:3000. The example process is pre-filled, so you can press
**Draw and draft** straight away.

Other scripts:

```bash
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```

## Where the API key lives

The key is read only in `lib/anthropic.ts`, which runs inside the two route
handlers on the server. It is never prefixed with `NEXT_PUBLIC_`, never sent to
the browser, and there is no key field in the UI. If the key is missing, the app
says so in its error box instead of failing silently.

## Environment variables

| Name | Required | Used by | Notes |
| --- | --- | --- | --- |
| `ANTHROPIC_API_KEY` | yes | `app/api/parse`, `app/api/draft` | Server-side only. Never exposed to the browser. |

## Model settings

Set in `lib/anthropic.ts`:

- model `claude-sonnet-4-6`
- `max_tokens` 2000

The two prompt templates (`specPrompt`, `docPrompt`) live in `lib/prompts.ts`.

## Deploying to Vercel

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project**, and import the repository.
3. Framework preset is detected as **Next.js**. Leave the build command
   (`next build`), output directory, and install command at their defaults.
4. Under **Environment Variables**, add:

   | Key | Value | Environments |
   | --- | --- | --- |
   | `ANTHROPIC_API_KEY` | your real key | Production, Preview, Development |

   Add it as a plain environment variable — **not** prefixed with `NEXT_PUBLIC_`,
   or it would be bundled into the browser.
5. **Deploy**.

To change the key later: Project → Settings → Environment Variables → edit, then
redeploy so the running deployment picks up the new value.

## Project structure

```
app/
  api/parse/route.ts    steps  -> spec        (Anthropic Messages API)
  api/draft/route.ts    spec   -> markdown    (Anthropic Messages API)
  page.tsx              the UI: inputs, tabs, downloads
  layout.tsx            IBM Plex Sans / Mono / Sans Arabic
  globals.css           the visual design
components/
  Swimlane.tsx          buildLayout + renderSvg, typed
lib/
  anthropic.ts          server-side model call and error mapping
  prompts.ts            specPrompt and docPrompt
  types.ts              Spec, Actor, Step, Transition
  text.ts               JSON extraction, markdown rendering, Arabic detection
  example.ts            the example process and template
prototype-reference.html  the original single-file prototype
```

## Scope

No database, no auth, no accounts, and nothing is saved. Each run is
self-contained: what you see in the browser is all the state there is. Use
**Download SVG** and **Download .md** to keep anything.
