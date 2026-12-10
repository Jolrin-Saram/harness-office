---
trigger: always_on
---
# CLD virtual office (harness-office plugin)
- When the user asks to open or show the virtual office, call the harness-office `open_office` tool.
- During cld harness work, call the harness-office `verdict` tool once right after each cld-* gate returns its verdict (skill, verdict, a one-line note, phase; mode at phase 0). This overrides any "skip the office pane" note in the cld skills.
- Everything else (reading, editing, tests, commands, requests, rest) is tracked automatically by hooks: do not report it.
