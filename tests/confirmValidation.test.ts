import {
  areAllSectionsSelected,
  buildSubmissionPayload,
  createInitialFormState,
  MAX_COMMENT_LENGTH,
  validateConfirmationForm
} from '../miniprogram/utils/confirmValidation';
import { extractTokenFromQuery } from '../miniprogram/utils/tokenParser';
import { clampSeekSeconds, formatSeconds } from '../miniprogram/utils/timeFormat';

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

  test('comment exceeding 500 characters is rejected', () => {
    const form = createInitialFormState();
    form.intro.decision = 'request_changes';
    form.intro.comment = '改'.repeat(MAX_COMMENT_LENGTH + 1);
    form.chapters.decision = 'approve';
    form.audio.decision = 'approve';

    const res = validateConfirmationForm(form);
    expect(res.valid).toBe(false);
    expect(res.errors.intro).toContain('500');
  });

  test('valid form builds clean trimmed submission payload', () => {
    const form = createInitialFormState();
    form.intro.decision = 'approve';
    form.chapters.decision = 'request_changes';
    form.chapters.comment = '  第 2 章时间点建议改为 03:20  ';
    form.audio.decision = 'approve';

    const payload = buildSubmissionPayload(form);
    expect(payload).toEqual({
      intro: { decision: 'approve', comment: '' },
      chapters: { decision: 'request_changes', comment: '第 2 章时间点建议改为 03:20' },
      audio: { decision: 'approve', comment: '' }
    });
  });

  test('extractTokenFromQuery supports both direct token and MiniProgram QR scene params', () => {
    expect(extractTokenFromQuery({ token: 'tok_pending_demo' })).toBe('tok_pending_demo');
    expect(extractTokenFromQuery({ scene: encodeURIComponent('token=tok_submitted_demo') })).toBe(
      'tok_submitted_demo'
    );
    expect(extractTokenFromQuery({ scene: 't=tok_expired_demo&src=qr' })).toBe('tok_expired_demo');
    expect(extractTokenFromQuery({ scene: 'tok_pending_demo' })).toBe('tok_pending_demo');
    expect(extractTokenFromQuery({ token: 'invalid token with spaces!' })).toBe('');
    expect(extractTokenFromQuery({})).toBe('');
  });

  test('time formatting and seek clamping handle edge values', () => {
    expect(formatSeconds(0)).toBe('00:00');
    expect(formatSeconds(65)).toBe('01:05');
    expect(formatSeconds(1845)).toBe('30:45');
    expect(formatSeconds(-5)).toBe('00:00');
    expect(clampSeekSeconds(-10, 100)).toBe(0);
    expect(clampSeekSeconds(150, 100)).toBe(100);
    expect(clampSeekSeconds(45, 100)).toBe(45);
  });
});
