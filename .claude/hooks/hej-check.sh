#!/bin/bash
# Hook: check if user prompt is "hej" and inject startup routine context
input=$(cat)
prompt=$(echo "$input" | jq -r '.prompt // .user_prompt // .message // empty' 2>/dev/null)

if echo "$prompt" | grep -qiE '^hej[!. ]*$'; then
  cat <<'HOOK_OUTPUT'
{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"RUTIN: Användaren sa hej. Kör startup-rutinen: 1) Starta dev-servern (npm run dev) i bakgrunden om den inte redan körs på port 5175, 2) Öppna en ny Chrome-sida på http://localhost:5175 via chrome-devtools MCP, 3) Läs session-memory-filerna och sammanfatta senaste sessionen samt lista pågående/pending tasks."}}
HOOK_OUTPUT
fi
