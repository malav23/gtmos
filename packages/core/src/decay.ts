/** Exponential recency decay: 1.0 at detection, 0.5 after one half-life. */
export function recencyDecay(detectedAt: Date, now: Date, halfLifeDays: number): number {
  const ageDays = Math.max(0, (now.getTime() - detectedAt.getTime()) / 86_400_000)
  if (halfLifeDays <= 0) return ageDays === 0 ? 1 : 0
  return Math.pow(0.5, ageDays / halfLifeDays)
}

export function isExpired(expiresAt: Date | null | undefined, now: Date): boolean {
  return !!expiresAt && expiresAt.getTime() <= now.getTime()
}
