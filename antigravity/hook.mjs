// Antigravity hook handler (hooks.json runs it for every event): reads the event JSON on stdin,
// moves the agent in the office, answers {} so it never changes what Antigravity decides.
import { createHash } from 'node:crypto'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { load, office, save } from './core.mjs'

const { goStation, leaveClient, logEvent, removeSub, setMainTool, skillKey, spawnClient, stationOf, applyCall } = office
const SETTLE_MS = 1500
const CLIENT_STAY_MS = 4000

// Antigravity tool names (run_command, view_file, replace_file_content, search_web, ...) to office stations
export function stationOfAg(name, args) {
  const n = String(name).toLowerCase()
  if (/command|terminal|shell/.test(n)) return stationOf('Bash', { command: String(args.CommandLine ?? args.command ?? '') })
  if (/browser|url|web/.test(n)) return 'web'
  if (/mcp/.test(n)) return 'mcp'
  if (/edit|write|replace|create|delete|move/.test(n)) return 'edit'
  if (/view|read|grep|find|search|list|codebase/.test(n)) return 'read'
  if (/notify|ask|question/.test(n)) return 'ask'
  if (/task|plan|todo/.test(n)) return 'plan'
  return null
}

// a file name or the first word of a command, never the full command or file contents
export function labelOf(name, args) {
  const file = Object.entries(args).find(([k, v]) => /path|file|target/i.test(k) && typeof v === 'string' && v)?.[1]
  if (file) return `${name} · ${file.split(/[\\/]/).pop()}`.slice(0, 32)
  const cmd = String(args.CommandLine ?? args.command ?? '').trim().split(/\s+/)[0]?.split(/[\\/]/).pop()
  return cmd ? `${name} · ${cmd.slice(0, 12)}` : String(name)
}

export function apply(st, ev, now = Date.now()) {
  let r = st.run
  let claim = false
  const args = ev.toolCall?.args && typeof ev.toolCall.args === 'object' ? ev.toolCall.args : {}
  const name = String(ev.toolCall?.name ?? '')
  if (ev.workspacePaths?.[0]) st.folder = basename(ev.workspacePaths[0]) || st.folder

  // the client brings the request, then walks out and is cleared
  if (st.client && now - st.client.at > CLIENT_STAY_MS) r = leaveClient(r, st.client.id)
  if (st.client && now - st.client.at > CLIENT_STAY_MS * 2) { r = removeSub(r, st.client.id); st.client = null }
  // walk only once a kind of work has lasted SETTLE_MS, so quick mixed calls just change the bubble
  if (st.pending && now - st.pending.at >= SETTLE_MS) { r = goStation(r, now, st.pending.station); st.pending = null }

  const event = ev.hookEventName
  if (event === 'SessionStart') claim = true
  if (event === 'PreInvocation') {
    const ask = ev.lastUserInput ? createHash('sha256').update(String(ev.lastUserInput)).digest('hex').slice(0, 16) : null
    if (ask && ask !== st.ask) {
      st.ask = ask
      claim = true
      st.client = { id: `client-${now}`, at: now }
      st.pending = null
      r = goStation(setMainTool(spawnClient(r, st.client.id), '요청 접수', 'ask'), now, 'ask')
    } else r = setMainTool(r, '생각 중…')
  }
  if (event === 'PreToolUse' && !/harness.?office/i.test(name + JSON.stringify(args).slice(0, 300))) {
    const skillPath = JSON.stringify(args).match(/(cld-[a-z-]+)[\\/]+SKILL\.md/i)
    const skill = skillPath ? skillKey(skillPath[1]) : null
    if (skill) {
      r = { ...applyCall(r, skill), cldAt: now }
      st.pending = null
    } else {
      const station = stationOfAg(name, args)
      r = setMainTool(r, labelOf(name, args), station)
      if (station && station !== r.station && st.pending?.station !== station) st.pending = { station, at: now }
    }
  }
  if (event === 'PostToolUse' && ev.error) r = logEvent(r, 'error', name)
  if (event === 'Stop') {
    st.pending = null
    r = goStation(setMainTool({ ...r, mail: 0 }, '휴식 중', 'rest'), now, 'rest')
  }
  st.run = r
  return { claim }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  let input = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', d => { input += d })
  process.stdin.on('end', () => {
    try {
      const ev = JSON.parse(input || '{}')
      const st = load(ev.conversationId)
      save(st, apply(st, ev))
    } catch (err) {
      process.stderr.write(`harness-office: ${err.message}\n`)
    }
    process.stdout.write('{}\n') // never decides anything; exit 0 either way
  })
}
