import { SIGNAL_TYPES, type SignalCategory, type SignalType } from '@gtmos/shared'
import { recencyDecay } from './decay'

export interface ScorableSignal {
  type: string
  category: SignalCategory
  strength: number
  relevance: number
  confidence: number
  detectedAt: Date
  expiresAt?: Date | null
}

export function signalDefaults(type: string) {
  const def = (SIGNAL_TYPES as Record<string, { category: SignalCategory; strength: number; halfLifeDays: number }>)[type]
  return def ?? { category: 'company_change' as SignalCategory, strength: 0.4, halfLifeDays: 45 }
}

/** effective = strength × relevance × confidence × recency_decay  (0..1) */
export function effectiveSignalScore(s: ScorableSignal, now = new Date()): number {
  if (s.expiresAt && s.expiresAt.getTime() <= now.getTime()) return 0
  const { halfLifeDays } = signalDefaults(s.type)
  const decay = recencyDecay(s.detectedAt, now, halfLifeDays)
  return clamp01(s.strength) * clamp01(s.relevance) * clamp01(s.confidence) * decay
}

/** Points (0..100) contributed by a signal — used for the timeline "score impact" badge. */
export function signalScoreImpact(s: ScorableSignal, now = new Date()): number {
  const eff = effectiveSignalScore(s, now)
  const sign = s.category === 'negative' ? -1 : 1
  return Math.round(sign * eff * 20)
}

export function defaultExpiry(type: string, detectedAt: Date): Date {
  const { halfLifeDays } = signalDefaults(type)
  return new Date(detectedAt.getTime() + halfLifeDays * 3 * 86_400_000)
}

/**
 * Aggregate several signals into a 0..100 dimension score using a saturating sum:
 * score = 100 × (1 − Π(1 − eff_i)). One strong signal ≈ 85, several medium ≈ 90+.
 */
export function aggregateSignals(signals: ScorableSignal[], now = new Date()): number {
  let remaining = 1
  for (const s of signals) remaining *= 1 - effectiveSignalScore(s, now)
  return Math.round((1 - remaining) * 100)
}

export const TIMING_CATEGORIES: SignalCategory[] = ['company_change', 'leadership', 'hiring', 'technology']
export const INTENT_CATEGORIES: SignalCategory[] = ['first_party_intent']
export const ENGAGEMENT_CATEGORIES: SignalCategory[] = ['engagement']

export function partitionSignals(signals: ScorableSignal[]) {
  return {
    timing: signals.filter((s) => TIMING_CATEGORIES.includes(s.category)),
    intent: signals.filter((s) => INTENT_CATEGORIES.includes(s.category)),
    engagement: signals.filter((s) => ENGAGEMENT_CATEGORIES.includes(s.category)),
    negative: signals.filter((s) => s.category === 'negative'),
  }
}

export function isKnownSignalType(t: string): t is SignalType {
  return t in SIGNAL_TYPES
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n))
}
