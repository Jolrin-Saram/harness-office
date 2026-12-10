# harness-office

A Claude Code mod and Google Antigravity plugin that turns your session into a 2D pixel virtual office.
Claude walks between department rooms as it works, subagents come and go through the lobby,
and the **cld harness** gates stamp their verdicts on each desk.

Claude Code 세션(그리고 Antigravity 에이전트)을 2D 픽셀 가상 오피스로 보여 주는 모드예요. Claude가 일하는 대로 부서를 오가고,
서브에이전트는 로비로 출퇴근하며, cld 하네스의 게이트 판정은 책상마다 결재 도장으로 찍혀요.

## Install / 설치

From a terminal (터미널), add the marketplace first, then install:

```
claude plugin marketplace add Jolrin-Saram/harness-office
claude plugin install harness-office@harness-office
```

Or inside Claude Code (Claude Code 안에서):

```
/plugin marketplace add Jolrin-Saram/harness-office
/plugin install harness-office@harness-office
```

Desktop app: **+ → Plugins → Add marketplace** → `Jolrin-Saram/harness-office`, then add **harness-office**.

Restart the session after installing, then run `/cld-office`. 설치 후 세션을 다시 시작하고 `/cld-office`를 실행하세요.

Update / 업데이트: `claude plugin update harness-office@harness-office`

## What it shows / 보여 주는 것

- **Popup window** (`/cld-office`): a resizable pixel office with 13 department rooms (cld phases 0–12), a lobby and a subagent zone.
  - Outside cld work, Claude walks to the room for the tool in use: reading → 자료실, editing → 개발팀, tests → QA실, git → 결재실, other commands → 시설관리팀, web → 협업실, plans → 일정관리실, MCP tools → 통제실.
  - During cld work, Claude stays in the phase room and each gate's verdict lands as a stamp (승인 / 조정 / 인계 / 반려 / 생략).
  - Your prompt arrives as a client at reception; permission prompts show Claude waiting with a sign; failures and stops pop over Claude; between turns Claude takes a coffee break.
  - "생각 중…" / "답변 작성 중…" bubbles while the model thinks or writes.
  - Notifications and messages to the session land in the lobby mailbox.
  - Claude from your other sessions on the same computer shows up as coworkers (☆ folder name).
  - Right panel: the workflow line with every department, its staff, their stamps and who is working now.
- **Side pane** (`/cld-office pane`): the same state as text inside Claude Code.
- `/cld-office reset` clears the recorded run.
- Tool `mcp__harness-office__verdict`: cld gates call it to record `continue | narrow | handoff | block | skip`.

The office works without the cld skills too; the phase rooms and stamps only fill in when cld skills run.
cld 스킬이 없어도 일반 근무 장면은 그대로 동작해요. 단계 방과 도장은 cld 스킬을 쓸 때 채워져요.

## Antigravity

Needs Node.js 22.18 or newer on the PATH (`node --version`). Node.js 22.18 이상이 필요해요.

```
agy plugin install https://github.com/Jolrin-Saram/harness-office
```

Without the `agy` CLI (CLI가 없으면): clone the repository into `~/.gemini/config/plugins/harness-office`.

```
git clone https://github.com/Jolrin-Saram/harness-office ~/.gemini/config/plugins/harness-office
```

Restart Antigravity, then ask the agent to open the virtual office ("가상 오피스 열어줘"); it calls the `open_office` tool.
Antigravity를 다시 시작하고 에이전트에게 "가상 오피스 열어줘"라고 하면 팝업이 열려요.

- Hooks (`hooks.json`) follow the agent: requests, file reads, edits, tests, git, commands, web, errors and rest. Reading a `cld-*/SKILL.md` walks it to that gate's desk.
- The MCP server (`mcp_config.json`) adds `open_office` and `verdict`; the always-on rule (`rules/harness-office.md`) tells the agent to call `verdict` after each cld gate.
- Antigravity has its own office (`~/.gemini/antigravity-office/`, window title "Antigravity 가상 오피스"), apart from Claude Code's. Several Antigravity conversations share it as coworkers.
  Antigravity 오피스는 Claude Code 오피스와 완전히 분리된 별도 창이에요.
- Update / 업데이트: `agy plugin install https://github.com/Jolrin-Saram/harness-office` again, or `git pull` in the cloned folder.

## Platforms / 지원 환경

- Windows: opens as a Microsoft Edge app window (`msedge --app=…`), falling back to the default browser.
- macOS: Chrome or Edge app window, falling back to the default browser.
- Linux: the default browser (`xdg-open`).

## Files and privacy / 파일과 개인정보

The mod writes only to `~/.claude/cld-office/` on your computer: `office.html`, `state.js` (the scene),
`owner.txt` (which session the popup shows), `peer-<session>.js` and `peers.json`/`peers.js` (your other sessions);
Antigravity writes the same kind of files to `~/.gemini/antigravity-office/`, plus `ag-run-<conversation>.json` and `ag-current.txt`. Requests are kept only as a short hash.
Speech bubbles show a tool name with a file name or the first word of a command, never the full command or file contents.
Nothing is sent anywhere.

## Develop / 개발

```
claude plugin validate .
claude plugin test .
agy plugin validate .
node antigravity/check.mjs
```

The shared scene logic lives in `hooks/office.ts` and `hooks/scene.ts`; `antigravity/` runs the same files with Node's built-in TypeScript support.

## License

MIT. See [LICENSE](LICENSE).
