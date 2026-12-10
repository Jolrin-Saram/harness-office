#!/usr/bin/env node
// harness-office MCP server for Google Antigravity: the two things its hooks cannot see.
// open_office opens the popup; verdict records a cld gate verdict. Everything else comes from hook.mjs.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { DIR, ROOT, load, office, save } from './core.mjs'

const { VERDICTS, applyVerdict, skillKey } = office
const VERSION = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/plugin.json'), 'utf8')).version

function openWindow() {
  const page = join(DIR, 'office.html')
  mkdirSync(DIR, { recursive: true })
  writeFileSync(page, readFileSync(join(ROOT, 'web/office.html'), 'utf8').replace('<title>CLD 가상 오피스</title>', '<title>Antigravity 가상 오피스</title>'))
  save(load(), { claim: true })
  const url = pathToFileURL(page).href
  const ok = argv => spawnSync(argv[0], argv.slice(1), { stdio: 'ignore', timeout: 15000 }).status === 0
  const app = [`--app=${url}`, '--window-size=1160,800']
  const popup = '가상 오피스 팝업 창을 열었어요.'
  const tab = '기본 브라우저로 가상 오피스를 열었어요.'
  if (process.platform === 'darwin') {
    if (ok(['open', '-na', 'Google Chrome', '--args', ...app])) return popup
    if (ok(['open', '-na', 'Microsoft Edge', '--args', ...app])) return popup
    if (ok(['open', url])) return tab
  } else if (process.platform === 'win32') {
    if (ok(['cmd', '/c', 'start', '', 'msedge', ...app])) return popup
    if (ok(['cmd', '/c', 'start', '', url])) return tab
  } else if (ok(['xdg-open', url])) return tab
  return `팝업을 열지 못했어요. 브라우저에서 직접 여세요: ${url}`
}

const TOOLS = [
  {
    name: 'open_office',
    description: 'Open the CLD virtual office popup window, a 2D pixel office that shows what the agent is doing. Call when the user asks to open or show the office.',
    inputSchema: { type: 'object', properties: {} },
    run: () => openWindow(),
  },
  {
    name: 'verdict',
    description:
      'Record a cld harness gate verdict in the CLD virtual office. Call once right after each cld-* skill (gate) returns its verdict. ' +
      'skill: the cld skill name (e.g. cld-linter). verdict: continue | narrow | handoff | block | skip. note: one short line on why. ' +
      'phase: harness phase 0-12 (optional; inferred when left out). mode: plan | exec, given once at phase 0.',
    inputSchema: {
      type: 'object',
      properties: {
        skill: { type: 'string' },
        verdict: { type: 'string', enum: VERDICTS },
        note: { type: 'string' },
        phase: { type: 'integer', minimum: 0, maximum: 12 },
        mode: { type: 'string', enum: ['plan', 'exec'] },
      },
      required: ['skill', 'verdict'],
    },
    run: ({ skill, verdict, note, phase, mode }) => {
      const key = skillKey(String(skill ?? ''))
      if (!key || !VERDICTS.includes(verdict)) return `ignored: unknown cld skill or verdict (${skill}, ${verdict})`
      const ph = Number.isInteger(phase) && phase >= 0 && phase <= 12 ? phase : undefined
      const md = mode === 'plan' || mode === 'exec' ? mode : undefined
      const st = load() // state is re-read per call: the hooks write it between calls
      st.run = { ...applyVerdict(st.run, key, verdict, String(note ?? '').slice(0, 120), ph, md), cldAt: Date.now() }
      save(st)
      return 'recorded'
    },
  },
]

// ---- MCP over stdio: one JSON-RPC message per line ----
const send = msg => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...msg })}\n`)

function handle(msg) {
  const { id, method, params } = msg
  if (method === 'initialize') {
    return { protocolVersion: params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'harness-office', version: VERSION } }
  }
  if (method === 'ping') return {}
  if (method === 'tools/list') return { tools: TOOLS.map(({ run: _, ...t }) => t) }
  if (method === 'tools/call') {
    const tool = TOOLS.find(t => t.name === params?.name)
    if (!tool) throw Object.assign(new Error(`unknown tool ${params?.name}`), { code: -32602 })
    try {
      return { content: [{ type: 'text', text: tool.run(params.arguments ?? {}) }] }
    } catch (err) {
      return { content: [{ type: 'text', text: `harness-office: ${err.message}` }], isError: true }
    }
  }
  if (id === undefined) return undefined // notifications need no answer
  throw Object.assign(new Error(`method not found: ${method}`), { code: -32601 })
}

createInterface({ input: process.stdin }).on('line', line => {
  if (!line.trim()) return
  let msg
  try { msg = JSON.parse(line) } catch { return send({ id: null, error: { code: -32700, message: 'parse error' } }) }
  try {
    const result = handle(msg)
    if (msg.id !== undefined && result !== undefined) send({ id: msg.id, result })
  } catch (err) {
    if (msg.id !== undefined) send({ id: msg.id, error: { code: err.code ?? -32603, message: err.message } })
  }
})
