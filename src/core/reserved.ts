// Model 2 geometry only. Renderers can check logo coverage without the encoder.
const centersByVersion: (readonly number[])[] = []

/** Alignment coordinates on either axis, adapted from Nayuki v1.8.0 (vendor/LICENSE). */
export function alignmentCenters(version: number): readonly number[] {
  const cached = centersByVersion[version]
  if (cached) return cached
  const centers: number[] = []
  if (version > 1) {
    const count = Math.floor(version / 7) + 2
    // Start at the far edge. The first gap can be shorter than the even step.
    const step = version === 32 ? 26 : 2 * Math.ceil((2 * version + 2) / (count - 1))
    centers[0] = 6
    for (let i = count - 1, p = 4 * version + 10; i > 0; i--, p -= step) {
      centers[i] = p
    }
  }
  return centersByVersion[version] = Object.freeze(centers)
}

/** All function modules, including their light cells. Inputs are in symbol coordinates. */
export function isFunctionModule(version: number, x: number, y: number): boolean {
  const n = 4 * version + 17
  if (x < 0 || y < 0 || x >= n || y >= n) return false
  if (x === 6 || y === 6) return true // Timing patterns
  // Finders, separators, both copies of the format word and the fixed dark cell.
  if ((x < 9 && y < 9) || (x >= n - 8 && y < 9) || (x < 9 && y >= n - 8)) return true
  if (version >= 7 && ((x >= n - 11 && y < 6) || (y >= n - 11 && x < 6))) return true

  const centers = alignmentCenters(version)
  for (const cx of centers) {
    if (Math.abs(x - cx) > 2) continue
    for (const cy of centers) {
      if (Math.abs(y - cy) > 2) continue
      // No alignment squares at the three finder corners.
      return !((cx === 6 && (cy === 6 || cy === n - 7)) || (cx === n - 7 && cy === 6))
    }
  }
  return false
}
