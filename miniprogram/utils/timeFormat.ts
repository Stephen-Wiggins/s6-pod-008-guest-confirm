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

export interface ChapterTimeEntry {
  id: string;
  start_sec: number;
  title: string;
}

export function findActiveChapter<T extends ChapterTimeEntry>(
  chapters: T[] | undefined,
  currentSec: number
): T | null {
  if (!chapters || chapters.length === 0) {
    return null;
  }
  const safeSec = Number.isFinite(currentSec) && currentSec >= 0 ? currentSec : 0;
  let active = chapters[0];
  for (const ch of chapters) {
    if (safeSec >= ch.start_sec) {
      active = ch;
    } else {
      break;
    }
  }
  return active;
}
