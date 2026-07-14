#!/bin/bash
# Hook: when the user greets with "hej"/"hello", inject the startup routine.
# Routine (decided with Calle 2026-07-13):
#   1) Turn on remote control — ensure the Chrome debug instance is up on :9003.
#   2) Recap — summarize the last session + a prioritized backlog.
#   Do NOT start the dev server. Answer in Swedish.
input=$(cat)
prompt=$(echo "$input" | jq -r '.prompt // .user_prompt // .message // empty' 2>/dev/null)

if echo "$prompt" | grep -qiE '^(hej|hello)[!. ]*$'; then
  cat <<'HOOK_OUTPUT'
{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"RUTIN (hej/hello) — kör dessa steg och svara på svenska:\n1) SLÅ PÅ REMOTE CONTROL: säkerställ att Chrome-debuginstansen kör på port 9003. Kolla först `curl -s http://localhost:9003/json/version` — svarar den, ÅTERANVÄND den befintliga (starta ALDRIG en dubblett). Svarar den inte, starta en headless Chrome-debug på :9003 (t.ex. \"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome\" --headless=new --remote-debugging-port=9003 --user-data-dir=\"$HOME/.chrome-debug-produlog\" >/dev/null 2>&1 &) så att chrome-devtools MCP kan driva/verifiera direkt.\n2) RECAP: läs MEMORY.md + de senaste session_*.md + relevanta feedback-minnen, sammanfatta kort vad förra sessionen åstadkom och lista pågående/pending arbete i prioriterad ordning, och flagga ev. omedelbart nästa steg.\nSTARTA INTE dev-servern (den automationen är fortfarande oönskad — bara remote control + recap)."}}
HOOK_OUTPUT
fi
