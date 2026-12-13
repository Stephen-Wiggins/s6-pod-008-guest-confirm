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

export function formatLocalTimestamp(
  iso: string | null | undefined,
  tzOffsetMinutes?: number
): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso
      .trim()
      .replace('T', ' ')
      .replace(/^(\d{4})-(\d{2})-(\d{2})/, '$1/$2/$3')
      .slice(0, 16);
  }
  const offsetMin =
    typeof tzOffsetMinutes === 'number' && Number.isFinite(tzOffsetMinutes)
      ? tzOffsetMinutes
      : -date.getTimezoneOffset();
  const shifted = new Date(date.getTime() + offsetMin * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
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
