export function formatSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '00:00';
  }
  const whole = Math.floor(totalSeconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function clampSeekSeconds(targetSec: number, durationSec: number): number {
  if (!Number.isFinite(targetSec) || targetSec <= 0) {
    return 0;
  }
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return targetSec;
  }
  return Math.min(targetSec, durationSec);
}
