import test from 'node:test'
import assert from 'node:assert/strict'
import { selectProvider } from '../organizer.js'

test('AI_MODE can force simulation, otherwise OpenAI takes precedence over Anthropic', () => {
  const both = { OPENAI_API_KEY: 'test', ANTHROPIC_API_KEY: 'test' }
  assert.equal(selectProvider({ ...both, AI_MODE: 'simulated' }), 'simulated')
  assert.equal(selectProvider(both), 'openai')
  assert.equal(selectProvider({ OPENAI_API_KEY: 'test' }), 'openai')
  assert.equal(selectProvider({ OPENAI_API_KEY: '', ANTHROPIC_API_KEY: 'test' }), 'anthropic')
  assert.equal(selectProvider({ ANTHROPIC_AUTH_TOKEN: 'test' }), 'anthropic')
  assert.equal(selectProvider({ AI_MODE: 'live' }), 'simulated')
})
