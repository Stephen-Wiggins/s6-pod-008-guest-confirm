import {
  ConfirmationFormState,
  ConfirmationSubmissionPayload,
  ReviewSectionKey
} from '../types/confirmation';

export const REVIEW_SECTIONS: ReviewSectionKey[] = ['intro', 'chapters', 'audio'];

export const SECTION_LABELS: Record<ReviewSectionKey, string> = {
  intro: '节目介绍',
  chapters: '章节列表',
  audio: '剪辑版本试听'
};

export const MAX_COMMENT_LENGTH = 500;

export function countCommentChars(value: string): number {
  return Array.from(value).length;
}

export function truncateComment(value: string, maxLength = MAX_COMMENT_LENGTH): string {
  const chars = Array.from(value);
  return chars.length <= maxLength ? value : chars.slice(0, maxLength).join('');
}

export interface ValidationResult {
  allSelected: boolean;
  valid: boolean;
  firstInvalidSection: ReviewSectionKey | null;
  errors: Record<ReviewSectionKey, string>;
  toastMessage: string;
}

export function createInitialFormState(): ConfirmationFormState {
  return {
    intro: { decision: null, comment: '' },
    chapters: { decision: null, comment: '' },
    audio: { decision: null, comment: '' }
  };
}

export function areAllSectionsSelected(form: ConfirmationFormState): boolean {
  return REVIEW_SECTIONS.every((key) => form[key].decision !== null);
}

export function validateConfirmationForm(form: ConfirmationFormState): ValidationResult {
  const errors: Record<ReviewSectionKey, string> = {
    intro: '',
    chapters: '',
    audio: ''
  };

  const allSelected = areAllSectionsSelected(form);
  let firstInvalidSection: ReviewSectionKey | null = null;
  let toastMessage = '';

  if (!allSelected) {
    const missingKey = REVIEW_SECTIONS.find((key) => form[key].decision === null) || null;
    firstInvalidSection = missingKey;
    if (missingKey) {
      errors[missingKey] = `请先选择「${SECTION_LABELS[missingKey]}」的确认结果`;
      toastMessage = '请先完成全部三块内容的核对选择';
    }
    return {
      allSelected: false,
      valid: false,
      firstInvalidSection,
      errors,
      toastMessage
    };
  }

  for (const key of REVIEW_SECTIONS) {
    const item = form[key];
    if (item.decision === 'request_changes') {
      const trimmed = item.comment.trim();
      if (trimmed.length === 0) {
        errors[key] = `已选择「需要修改」，请填写「${SECTION_LABELS[key]}」的修改意见`;
        if (!firstInvalidSection) {
          firstInvalidSection = key;
          toastMessage = `请填写「${SECTION_LABELS[key]}」的修改意见`;
        }
      } else if (countCommentChars(item.comment) > MAX_COMMENT_LENGTH) {
        const len = countCommentChars(item.comment);
        errors[key] = `修改意见不能超过 ${MAX_COMMENT_LENGTH} 字（当前 ${len} 字）`;
        if (!firstInvalidSection) {
          firstInvalidSection = key;
          toastMessage = `「${SECTION_LABELS[key]}」修改意见不能超过 ${MAX_COMMENT_LENGTH} 字`;
        }
      }
    }
  }

  return {
    allSelected: true,
    valid: firstInvalidSection === null,
    firstInvalidSection,
    errors,
    toastMessage
  };
}

export function buildSubmissionPayload(
  form: ConfirmationFormState
): ConfirmationSubmissionPayload {
  const validation = validateConfirmationForm(form);
  if (!validation.valid) {
    throw new Error(validation.toastMessage || '确认表单校验未通过');
  }

  return {
    intro: {
      decision: form.intro.decision!,
      comment: form.intro.decision === 'request_changes' ? form.intro.comment.trim() : ''
    },
    chapters: {
      decision: form.chapters.decision!,
      comment: form.chapters.decision === 'request_changes' ? form.chapters.comment.trim() : ''
    },
    audio: {
      decision: form.audio.decision!,
      comment: form.audio.decision === 'request_changes' ? form.audio.comment.trim() : ''
    }
  };
}
