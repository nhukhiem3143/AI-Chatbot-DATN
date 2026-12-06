import type { GradeRow } from '../types'

/**
 * Quy đổi điểm hệ 10 sang điểm chữ (thang 4, tính theo 40% thành phần – 60% thi).
 * A+ : 9.0 – 10   → 4.0
 * A  : 8.5 – 8.9  → 3.7
 * B+ : 8.0 – 8.4  → 3.5
 * B  : 7.0 – 7.9  → 3.0
 * C+ : 6.5 – 6.9  → 2.5
 * C  : 5.5 – 6.4  → 2.0
 * D+ : 5.0 – 5.4  → 1.5
 * D  : 4.0 – 4.9  → 1.0
 * F  : < 4.0      → 0  (Không đạt)
 */
export function letterOf(score: number): string {
  if (score >= 9.0) return 'A+'
  if (score >= 8.5) return 'A'
  if (score >= 8.0) return 'B+'
  if (score >= 7.0) return 'B'
  if (score >= 6.5) return 'C+'
  if (score >= 5.5) return 'C'
  if (score >= 5.0) return 'D+'
  if (score >= 4.0) return 'D'
  return 'F'
}

/** Điểm hệ 4 tương ứng. */
export function pointOf(score: number): number {
  const map: Record<string, number> = {
    'A+': 4.0, A: 3.7, 'B+': 3.5, B: 3.0,
    'C+': 2.5, C: 2.0, 'D+': 1.5, D: 1.0, F: 0,
  }
  return map[letterOf(score)] ?? 0
}

export function gpaOf(rows: GradeRow[]): number {
  const credits = rows.reduce((s, r) => s + r.credits, 0)
  if (!credits) return 0
  return rows.reduce((s, r) => s + pointOf(r.score) * r.credits, 0) / credits
}

export function letterTone(letter: string): 'green' | 'blue' | 'amber' | 'rose' {
  if (letter === 'A+' || letter === 'A' || letter === 'B+') return 'green'
  if (letter === 'B' || letter === 'C+') return 'blue'
  if (letter === 'F') return 'rose'
  return 'amber'
}