const buckets = new Map<string, number[]>()

export function isRateLimited(
  key: string,
  limit = 20,
  windowMs = 60_000,
  now = Date.now()
): boolean {
  const hits = (buckets.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs)

  if (hits.length >= limit) {
    buckets.set(key, hits)
    return true
  }

  hits.push(now)
  buckets.set(key, hits)
  return false
}

export function resetRateLimit(): void {
  buckets.clear()
}
