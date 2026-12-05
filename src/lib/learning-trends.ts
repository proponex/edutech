import type { StudentAnalysisTrendPoint } from '@/types';

/**
 * Buckets completion and assessment timestamps into a 6-week cumulative trend
 * for the shared "Pace & Consistency" SVG line graph.
 */
export function buildStudentWeeklyTrend(
  timestamps: string[],
  totalUnits: number,
  nowMs: number = Date.now()
): StudentAnalysisTrendPoint[] {
  const validMs = timestamps
    .map((ts) => new Date(ts).getTime())
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);

  if (validMs.length === 0) {
    return [];
  }

  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const latestMs = validMs[validMs.length - 1];
  const isHistorical = nowMs - latestMs >= 6 * WEEK_MS;
  const windowEndMs = isHistorical ? latestMs + 1 : nowMs;
  const windowStartMs = windowEndMs - 6 * WEEK_MS;
  const denominator = Math.max(totalUnits, validMs.length, 1);

  const baselineCount = validMs.filter((ms) => ms < windowStartMs).length;
  const points: StudentAnalysisTrendPoint[] = [];

  for (let i = 0; i < 6; i += 1) {
    const bucketStart = windowStartMs + i * WEEK_MS;
    const bucketEnd = windowStartMs + (i + 1) * WEEK_MS;
    const inBucket = validMs.filter((ms) => ms >= bucketStart && ms < bucketEnd).length;
    const cumCount =
      baselineCount + validMs.filter((ms) => ms >= windowStartMs && ms < bucketEnd).length;
    const label = i === 5 ? (isHistorical ? 'Latest' : 'Current') : `Wk ${i + 1}`;
    points.push({
      label,
      percentage: Math.min(100, Math.round((cumCount / denominator) * 100)),
      completedCount: inBucket,
    });
  }

  return points;
}
