import { createAnthropic } from '@ai-sdk/anthropic'
import type { LanguageModel } from 'ai'

let _model: LanguageModel | null = null

export function modelId() {
  return process.env.AI_MODEL || 'claude-opus-5'
}

export function aiConfigured() {
  return !!process.env.ANTHROPIC_API_KEY
}

export function getModel(): LanguageModel {
  if (!_model) {
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set')
    const anthropic = createAnthropic({ apiKey })
    _model = anthropic(modelId())
  }
  return _model
}

/** Test seam: inject a fake model. */
export function setModel(m: LanguageModel | null) {
  _model = m
}
