import type { AutomationPoint, PlaylistClip } from '@shared/types';

/**
 * Evaluates normalized (0..1) automation curve value at a specific beat.
 */
export function evaluateAutomationPoints(points: AutomationPoint[], localBeat: number): number | null {
  if (!points.length) return null;
  const sorted = [...points].sort((a, b) => a.beat - b.beat);
  if (localBeat <= sorted[0].beat) return sorted[0].value;
  if (localBeat >= sorted[sorted.length - 1].beat) return sorted[sorted.length - 1].value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const p0 = sorted[i];
    const p1 = sorted[i + 1];
    if (localBeat >= p0.beat && localBeat <= p1.beat) {
      const span = p1.beat - p0.beat;
      if (span <= 0.00001) return p1.value;
      const t = (localBeat - p0.beat) / span;

      if (p0.curve === 'step') {
        return p0.value;
      }
      if (p0.curve === 'bezier') {
        const tension = p0.tension ?? 0;
        const curvedT = tension >= 0 ? Math.pow(t, 1 + tension * 2) : 1 - Math.pow(1 - t, 1 + Math.abs(tension) * 2);
        return p0.value + (p1.value - p0.value) * curvedT;
      }
      return p0.value + (p1.value - p0.value) * t;
    }
  }
  return null;
}

export function collectAutomationValuesAtBeat(
  clips: PlaylistClip[],
  beat: number
): Array<{ target: NonNullable<PlaylistClip['automationTarget']>; value: number }> {
  const results: Array<{ target: NonNullable<PlaylistClip['automationTarget']>; value: number }> = [];
  for (const clip of clips) {
    if (clip.type !== 'automation' || !clip.automationTarget || !clip.automationPoints?.length) continue;
    if (beat >= clip.startBeat && beat <= clip.startBeat + clip.durationBeats) {
      const norm = evaluateAutomationPoints(clip.automationPoints, beat - clip.startBeat);
      if (norm !== null) {
        const { min, max } = clip.automationTarget;
        results.push({
          target: clip.automationTarget,
          value: min + norm * (max - min),
        });
      }
    }
  }
  return results;
}
