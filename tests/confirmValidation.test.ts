import {
  areAllSectionsSelected,
  buildSubmissionPayload,
  countCommentChars,
  createInitialFormState,
  MAX_COMMENT_LENGTH,
  REVIEW_SECTIONS,
  truncateComment,
  validateConfirmationForm
} from '../miniprogram/utils/confirmValidation';
import { getMockConfirmation, resetMockConfirmations } from '../miniprogram/mocks/confirmationsMock';
import { extractTokenFromQuery } from '../miniprogram/utils/tokenParser';
import {
  clampSeekSeconds,
  findActiveChapter,
  formatLocalTimestamp,
  formatSeconds
} from '../miniprogram/utils/timeFormat';

describe('confirmValidation & helpers', () => {
  test('submit is disabled when 0, 1, or 2 sections are selected', () => {
    const form = createInitialFormState();
    expect(areAllSectionsSelected(form)).toBe(false);
    expect(validateConfirmationForm(form).valid).toBe(false);

    form.intro.decision = 'approve';
    expect(areAllSectionsSelected(form)).toBe(false);

    form.chapters.decision = 'approve';
    expect(areAllSectionsSelected(form)).toBe(false);
    const res = validateConfirmationForm(form);
    expect(res.valid).toBe(false);
    expect(res.firstInvalidSection).toBe('audio');

    form.audio.decision = 'approve';
    expect(areAllSectionsSelected(form)).toBe(true);
    expect(validateConfirmationForm(form).valid).toBe(true);
  });

  test('request_changes with empty or whitespace-only comment fails validation with explicit message', () => {
    const form = createInitialFormState();
    form.intro.decision = 'approve';
    form.chapters.decision = 'request_changes';
    form.chapters.comment = '   ';
    form.audio.decision = 'approve';

    const res = validateConfirmationForm(form);
    expect(res.allSelected).toBe(true);
    expect(res.valid).toBe(false);
    expect(res.firstInvalidSection).toBe('chapters');
    expect(res.errors.chapters).toContain('需要修改');
    expect(res.toastMessage).toContain('章节列表');
    expect(() => buildSubmissionPayload(form)).toThrow();
  });

  test('per-section whitespace-only, exact 500 chars, 501 chars, and emoji surrogate pairs are validated accurately', () => {
    for (const section of REVIEW_SECTIONS) {
      // Whitespace-only must fail for every section
      const wsForm = createInitialFormState();
      wsForm.intro.decision = 'approve';
      wsForm.chapters.decision = 'approve';
      wsForm.audio.decision = 'approve';
      wsForm[section].decision = 'request_changes';
      wsForm[section].comment = '  \n\t  ';

      const wsRes = validateConfirmationForm(wsForm);
      expect(wsRes.valid).toBe(false);
      expect(wsRes.firstInvalidSection).toBe(section);
      expect(wsRes.errors[section]).toContain('需要修改');

      // Exact 500 Unicode chars (including surrogate-pair emoji) must pass
      const exact500Form = createInitialFormState();
      exact500Form.intro.decision = 'approve';
      exact500Form.chapters.decision = 'approve';
      exact500Form.audio.decision = 'approve';
      exact500Form[section].decision = 'request_changes';
      exact500Form[section].comment = `${'改'.repeat(498)}👍🎙`;
      expect(countCommentChars(exact500Form[section].comment)).toBe(500);
      expect(validateConfirmationForm(exact500Form).valid).toBe(true);

      // 501 Unicode chars must fail
      const over501Form = createInitialFormState();
      over501Form.intro.decision = 'approve';
      over501Form.chapters.decision = 'approve';
      over501Form.audio.decision = 'approve';
      over501Form[section].decision = 'request_changes';
      over501Form[section].comment = `${'改'.repeat(499)}👍🎙`;
      expect(countCommentChars(over501Form[section].comment)).toBe(501);
      const overRes = validateConfirmationForm(over501Form);
      expect(overRes.valid).toBe(false);
      expect(overRes.errors[section]).toContain('500');
    }

    // truncateComment never splits a surrogate-pair emoji at boundary
    const truncated = truncateComment(`${'a'.repeat(499)}😀xyz`, MAX_COMMENT_LENGTH);
    expect(countCommentChars(truncated)).toBe(500);
    expect(truncated.endsWith('😀')).toBe(true);
  });

  test('valid form builds clean trimmed submission payload', () => {
    const form = createInitialFormState();
    form.intro.decision = 'approve';
    form.chapters.decision = 'request_changes';
    form.chapters.comment = '  第 2 章时间点建议改为 00:25  ';
    form.audio.decision = 'approve';

    const payload = buildSubmissionPayload(form);
    expect(payload).toEqual({
      intro: { decision: 'approve', comment: '' },
      chapters: { decision: 'request_changes', comment: '第 2 章时间点建议改为 00:25' },
      audio: { decision: 'approve', comment: '' }
    });
  });

  test('extractTokenFromQuery handles direct token, QR scene, malformed %, double-encoding, empty, and conflicts', () => {
    expect(extractTokenFromQuery({ token: 'tok_pending_demo' })).toBe('tok_pending_demo');
    expect(extractTokenFromQuery({ scene: encodeURIComponent('token=tok_submitted_demo') })).toBe(
      'tok_submitted_demo'
    );
    // Double-encoded scene from WeChat QR code
    expect(
      extractTokenFromQuery({
        scene: encodeURIComponent(encodeURIComponent('token=tok_pending_demo'))
      })
    ).toBe('tok_pending_demo');
    expect(extractTokenFromQuery({ scene: 't=tok_expired_demo&src=qr' })).toBe('tok_expired_demo');
    expect(extractTokenFromQuery({ scene: 'tok_pending_demo' })).toBe('tok_pending_demo');
    // Malformed percent encoding must not crash
    expect(extractTokenFromQuery({ token: '%E0%A4%A' })).toBe('');
    expect(extractTokenFromQuery({ scene: 'token=%E0%A4%A' })).toBe('');
    // Empty / whitespace values
    expect(extractTokenFromQuery({ token: '   ', scene: '   ' })).toBe('');
    expect(extractTokenFromQuery({ token: 'invalid token with spaces!' })).toBe('');
    expect(extractTokenFromQuery({})).toBe('');
    // Conflict between token and scene: explicit valid token wins; explicit invalid token does NOT silently load scene
    expect(
      extractTokenFromQuery({ token: 'tok_pending_demo', scene: 'token=tok_submitted_demo' })
    ).toBe('tok_pending_demo');
    expect(
      extractTokenFromQuery({ token: 'bad token!', scene: 'token=tok_submitted_demo' })
    ).toBe('');
  });

  test('mock audio metadata matches 104s neural Mandarin MP3 asset, chapter timestamps stay in bounds, and IDs are strict UUIDs', () => {
    resetMockConfirmations();
    const record = getMockConfirmation('tok_pending_demo');
    expect(record.episode).not.toBeNull();
    const ep = record.episode!;
    expect(ep.audio_url).toBe('/assets/audio/fictional-episode-clip.mp3');
    expect(ep.duration_sec).toBe(104);
    for (const ch of ep.chapters) {
      expect(ch.start_sec).toBeGreaterThanOrEqual(0);
      expect(ch.start_sec).toBeLessThan(ep.duration_sec);
    }
    // Strict RFC 4122 UUID format on audit fields
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    expect(record.id).toMatch(uuidRe);
    expect(record.org_id).toMatch(uuidRe);
    expect(record.site_id).toMatch(uuidRe);
    expect(ep.id).toMatch(uuidRe);
  });

  test('time formatting, seek clamping, and chapter active lookup handle edge values', () => {
    expect(formatSeconds(0)).toBe('00:00');
    expect(formatSeconds(65)).toBe('01:05');
    expect(formatSeconds(104)).toBe('01:44');
    expect(formatSeconds(-5)).toBe('00:00');
    expect(clampSeekSeconds(-10, 104)).toBe(0);
    expect(clampSeekSeconds(150, 104)).toBe(104);
    expect(clampSeekSeconds(57, 104)).toBe(57);

    const chapters = [
      { id: 'ch-1', start_sec: 0, title: 'C1' },
      { id: 'ch-2', start_sec: 33, title: 'C2' },
      { id: 'ch-3', start_sec: 57, title: 'C3' },
      { id: 'ch-4', start_sec: 81, title: 'C4' }
    ];
    expect(findActiveChapter(chapters, 0)?.id).toBe('ch-1');
    expect(findActiveChapter(chapters, 32)?.id).toBe('ch-1');
    expect(findActiveChapter(chapters, 33)?.id).toBe('ch-2');
    expect(findActiveChapter(chapters, 62)?.id).toBe('ch-3');
    expect(findActiveChapter(chapters, 95)?.id).toBe('ch-4');
    expect(findActiveChapter([], 10)).toBeNull();
  });

  test('formatLocalTimestamp converts UTC ISO strings to local time including cross-day and cross-year rollovers', () => {
    // UTC+8 (+480 min) normal same-day conversion: 11:25Z -> 19:25
    expect(formatLocalTimestamp('2026-12-09T11:25:00Z', 480)).toBe('2026/12/09 19:25');
    // Cross-day rollover: 18:30Z -> next day 02:30 in UTC+8
    expect(formatLocalTimestamp('2026-12-09T18:30:00Z', 480)).toBe('2026/12/10 02:30');
    // Cross-year rollover: 2026-12-31T20:15:00Z -> 2027/01/01 04:15 in UTC+8
    expect(formatLocalTimestamp('2026-12-31T20:15:00Z', 480)).toBe('2027/01/01 04:15');
    // Negative offset (UTC-5 = -300 min) crossing backward to previous day
    expect(formatLocalTimestamp('2026-12-10T02:10:00Z', -300)).toBe('2026/12/09 21:10');
    // Explicit offset (+08:00) and timezone-less / invalid fallbacks
    expect(formatLocalTimestamp('2026-12-09T11:25:00+08:00', 480)).toBe('2026/12/09 11:25');
    expect(formatLocalTimestamp('not-a-timestamp')).toBe('not-a-timestamp');
    expect(formatLocalTimestamp(null)).toBe('');
    expect(formatLocalTimestamp('')).toBe('');
  });
});
