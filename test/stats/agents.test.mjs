import assert from 'node:assert/strict'
import test from 'node:test'
import { agentFromTrailer } from '../../skills/year-in-code/scripts/lib/agents.mjs'

test('names agents from trailers', () => {
  for (const [trailer, agent] of [
    ['Claude Fable 5.2 <noreply@anthropic.com>', 'Claude'],
    ['codex <codex@openai.com>', 'Codex'],
    ['Copilot <175728472+Copilot@users.noreply.github.com>', 'Copilot'],
    ['amp <amp@ampcode.com>', 'Amp'],
    ['Helper <bot@ANTHROPIC.com>', 'Claude'],
    ['OpenAI', 'Codex'], ['ChatGPT', 'Codex'], ['cursor', 'Cursor'],
    ['gemini', 'Gemini'], ['Jules', 'Gemini'], ['devin', 'Devin'],
    ['AIDER', 'aider'], ['windsurf', 'Windsurf'], ['codeium', 'Windsurf'],
    ['Sourcegraph', 'Amp'], ['Codex and Claude', 'Claude'],
  ]) {
    assert.equal(agentFromTrailer(trailer), agent, trailer)
  }
})

test('ignores people', () => {
  assert.equal(agentFromTrailer('Jane Doe <jane@example.com>'), null)
  assert.equal(agentFromTrailer('Camp Counselor <camp@example.com>'), null)
})
