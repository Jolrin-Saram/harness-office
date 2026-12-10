// Self-check for the Antigravity side: node antigravity/check.mjs
// Runs hook.mjs and server.mjs as Antigravity would, against a throwaway home folder.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const home = mkdtempSync(join(tmpdir(), 'ho-check-'))
const env = { ...process.env, USERPROFILE: home, HOME: home }
const office = join(home, '.gemini', 'antigravity-office')
let failed = 0
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++ }
const state = () => JSON.parse(readFileSync(join(office, 'state.js'), 'utf8').replace(/^window\.__office\(|\)$/g, ''))

const base = { conversationId: 'conv-1234-abcd', workspacePaths: ['/work/demo-app'], cwd: '/work/demo-app' }
function hook(ev) {
  const r = spawnSync(process.execPath, [join(here, 'hook.mjs')], { input: JSON.stringify({ ...base, ...ev }), env, encoding: 'utf8' })
  check(r.status === 0 && r.stdout.trim() === '{}', `hook ${ev.hookEventName} answers {} ${r.stderr ? `(stderr: ${r.stderr.trim()})` : ''}`)
}

hook({ hookEventName: 'SessionStart' })
hook({ hookEventName: 'PreInvocation', lastUserInput: 'fix the login bug', invocationNum: 1 })
let s = state()
check(s.actors.some(a => a.id.startsWith('client-')), 'a request brings a client')
check(s.where === 'Antigravity · demo-app', `where: ${s.where}`)
check(s.actors.some(a => a.body.includes('★ Antigravity')), 'the agent wears an Antigravity name plate')
hook({ hookEventName: 'PreToolUse', toolCall: { id: '1', name: 'run_command', args: { CommandLine: 'git status --short', Cwd: '/work' } } })
s = state()
check(JSON.stringify(s.actors).includes('run_command · git'), 'command label keeps the first word only')
check(!JSON.stringify(s).includes('--short'), 'the full command is not written')
hook({ hookEventName: 'PostToolUse', toolCall: { id: '1', name: 'run_command', args: {} }, error: 'exit 1' })
check(state().log[0].text.includes('실패'), 'a tool error is logged')
hook({ hookEventName: 'PreToolUse', toolCall: { id: '2', name: 'view_file', args: { AbsolutePath: '/x/cld-linter/SKILL.md' } } })
check(state().title.startsWith('5단계'), `reading a cld SKILL.md walks to its gate: ${state().title}`)

const srv = spawn(process.execPath, [join(here, 'server.mjs')], { env, stdio: ['pipe', 'pipe', 'inherit'] })
const replies = new Map()
let buf = ''
srv.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); replies.set(m.id, m); buf = buf.slice(i + 1) } })
for (const m of [
  { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '0' } } },
  { method: 'notifications/initialized' },
  { id: 2, method: 'tools/list' },
  { id: 3, method: 'tools/call', params: { name: 'verdict', arguments: { skill: 'cld-linter', verdict: 'block', note: 'dup code', phase: 8, mode: 'exec' } } },
  { id: 4, method: 'tools/call', params: { name: 'verdict', arguments: { skill: 'nope', verdict: 'continue' } } },
  { id: 5, method: 'bogus' },
]) srv.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`)
await new Promise(r => setTimeout(r, 1500))
srv.kill()
check(replies.get(1)?.result?.serverInfo?.name === 'harness-office', 'server initializes')
check(replies.get(2)?.result?.tools?.map(t => t.name).join() === 'open_office,verdict', 'server lists open_office and verdict')
check(replies.get(3)?.result?.content?.[0]?.text === 'recorded', 'verdict recorded')
check(/ignored/.test(replies.get(4)?.result?.content?.[0]?.text), 'unknown skill ignored')
check(replies.get(5)?.error?.code === -32601, 'unknown method refused')
check(replies.size === 5, 'no reply to a notification')
s = state()
check(s.title.startsWith('8단계') && s.title.includes('[실행 모드]'), `verdict moves the office: ${s.title}`)
check(s.log[0].text.includes('[반려] · dup code'), `stamp logged: ${s.log[0].text}`)

hook({ hookEventName: 'Stop', terminationReason: 'NO_TOOL_CALL' })
check(JSON.stringify(state().actors).includes('휴식 중'), 'stop sends the agent to rest')
check(readFileSync(join(office, 'peers.js'), 'utf8').includes('ag-conv-123'), 'listed as a coworker for other Antigravity conversations')
check(!existsSync(join(home, '.claude')), 'nothing written to the Claude Code office')

rmSync(home, { recursive: true, force: true })
console.log(failed ? `${failed} failed` : 'all passed')
process.exitCode = failed ? 1 : 0
