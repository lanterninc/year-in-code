const agents = [
  [/claude|anthropic/i, 'Claude'],
  [/codex|openai|chatgpt/i, 'Codex'],
  [/copilot/i, 'Copilot'],
  [/cursor/i, 'Cursor'],
  [/gemini|jules/i, 'Gemini'],
  [/devin/i, 'Devin'],
  [/aider/i, 'aider'],
  [/windsurf|codeium/i, 'Windsurf'],
  [/sourcegraph|\bamp\b/i, 'Amp'],
]

export function agentFromTrailer(value) {
  for (const [pattern, name] of agents) {
    if (pattern.test(value)) return name
  }
  return null
}
