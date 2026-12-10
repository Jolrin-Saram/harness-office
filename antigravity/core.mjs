// Shared by antigravity/hook.mjs (Antigravity hooks) and antigravity/server.mjs (its MCP tools).
// Reuses hooks/office.ts and hooks/scene.ts as they are: Node 22.18+ runs TypeScript by stripping types.
import { registerHooks } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

if (!process.features?.typescript) {
  process.stderr.write(`harness-office: Node ${process.version} cannot run TypeScript. Install Node 22.18 or newer.\n`)
  process.exit(0) // hooks fail open
}

// the shared sources import './office' without an extension (the Claude mod engine resolves it); Node needs '.ts'
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('.') && !/\.\w+$/.test(spec) && ctx.parentURL?.endsWith('.ts')) {
      return { ...next(`${spec}.ts`, ctx), format: 'module-typescript' }
    }
    const r = next(spec, ctx)
    return r.url.endsWith('.ts') ? { ...r, format: 'module-typescript' } : r
  },
})

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const office = await import(pathToFileURL(join(ROOT, 'hooks/office.ts')).href)
const { payloadOf, peerOf } = await import(pathToFileURL(join(ROOT, 'hooks/scene.ts')).href)

// its own office, apart from the Claude Code mod's ~/.claude/cld-office: own popup, owner and coworker list
export const DIR = join(homedir(), '.gemini', 'antigravity-office')
const HOLD_MS = 20000
const PEER_TTL_MS = 30 * 60000

const rd = f => { try { return readFileSync(join(DIR, f), 'utf8') } catch { return null } }
const wr = (f, s) => writeFileSync(join(DIR, f), s)
const safe = s => String(s).replace(/[^\w-]/g, '').slice(0, 64) || 'default'

// One office per Antigravity conversation; the MCP server acts on the conversation the hooks saw last.
export function load(cid) {
  const id = safe(cid ?? rd('ag-current.txt')?.trim() ?? 'default')
  let saved = null
  try { saved = JSON.parse(rd(`ag-run-${id}.json`) ?? 'null') } catch {}
  if (saved?.run) return { id, ...saved }
  let run = office.placeMain(office.EMPTY)
  run = { ...run, actors: run.actors.map(a => (a.kind === 'main' ? { ...a, label: 'Antigravity' } : a)) }
  return { id, run, folder: 'Antigravity' }
}

// claim: the person acted here, take the popup. Otherwise keep it, or take it once its owner went quiet.
export function save(st, { claim = false } = {}) {
  const now = Date.now()
  const sid = `ag-${st.id.slice(0, 8)}`
  mkdirSync(DIR, { recursive: true })
  wr(`ag-run-${st.id}.json`, JSON.stringify({ ...st, id: undefined }))
  wr('ag-current.txt', st.id)
  const [owner = '', at = '0'] = (rd('owner.txt') ?? '').trim().split(/\s+/)
  if (claim || owner === sid || !owner || now - Number(at) > HOLD_MS) wr('owner.txt', `${sid} ${now}`)
  if ((rd('owner.txt') ?? '').startsWith(`${sid} `)) {
    wr('state.js', `window.__office(${JSON.stringify(payloadOf(st.run, now, sid, `Antigravity · ${st.folder}`))})`)
  }
  wr(`peer-${sid}.js`, `window.__peer(${JSON.stringify(peerOf(st.run, now, sid, st.folder))})`)
  let list = []
  try { list = JSON.parse(rd('peers.json') ?? '[]') } catch {}
  list = [...list.filter(p => p.sid !== sid && now - p.at < PEER_TTL_MS), { sid, at: now }]
  wr('peers.json', JSON.stringify(list))
  wr('peers.js', `window.__peers(${JSON.stringify(list.map(p => p.sid))})`)
}
