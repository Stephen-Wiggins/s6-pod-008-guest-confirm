import {
  guestConfirmApi,
  GuestConfirmApiClient
} from '../../../services/guestConfirmApi';
import {
  ConfirmationFormState,
  ConfirmationRecord,
  ReviewSectionKey,
  SectionDecision
} from '../../../types/confirmation';
import {
  areAllSectionsSelected,
  buildSubmissionPayload,
  createInitialFormState,
  MAX_COMMENT_LENGTH,
  REVIEW_SECTIONS,
  truncateComment,
  validateConfirmationForm
} from '../../../utils/confirmValidation';
import {
  clampSeekSeconds,
  findActiveChapter,
  formatSeconds
} from '../../../utils/timeFormat';
import { extractTokenFromQuery, PageEntryQuery } from '../../../utils/tokenParser';

export type ConfirmViewState =
  | 'loading'
  | 'pending'
  | 'result'
  | 'submitted'
  | 'expired'
  | 'error';

export interface ConfirmPageData {
  token: string;
  viewState: ConfirmViewState;
  loadError: string;
  expiredReason: string;
  confirmation: ConfirmationRecord | null;
  formattedSubmittedAt: string;
  form: ConfirmationFormState;
  errors: Record<ReviewSectionKey, string>;
  allSelected: boolean;
  selectedCount: number;
  submitting: boolean;
  audioPlaying: boolean;
  audioCurrentSec: number;
  audioDurationSec: number;
  audioCurrentLabel: string;
  audioDurationLabel: string;
  activeChapterId: string;
  activeChapterTitle: string;
}

function formatTimestampLabel(iso: string | null): string {
  if (!iso) return '';
  return iso.replace('T', ' ').replace(/-/g, '/').slice(0, 16);
}

function countSelected(form: ConfirmationFormState): number {
  return REVIEW_SECTIONS.filter((k) => form[k].decision !== null).length;
}

export interface ConfirmPageCustom {
  onLoad(this: ConfirmPageInstance, query?: PageEntryQuery): Promise<void>;
  onHide(this: ConfirmPageInstance): void;
  onUnload(this: ConfirmPageInstance): void;
  onRetryLoad(this: ConfirmPageInstance): Promise<void>;
  loadConfirmation(this: ConfirmPageInstance, token: string): Promise<void>;
  initAudioPlayer(this: ConfirmPageInstance, audioUrl: string): void;
  destroyAudioPlayer(this: ConfirmPageInstance): void;
  onTogglePlay(this: ConfirmPageInstance): void;
  onSeekAudio(this: ConfirmPageInstance, e: { detail?: { value?: number } }): void;
  onSkipAudio(
    this: ConfirmPageInstance,
    e: { currentTarget?: { dataset?: { delta?: number | string } } }
  ): void;
  onTapChapter(
    this: ConfirmPageInstance,
    e: { currentTarget?: { dataset?: { id?: string; start?: number; title?: string } } }
  ): void;
  onDecisionChange(
    this: ConfirmPageInstance,
    e: {
      currentTarget?: { dataset?: { section?: ReviewSectionKey } };
      detail?: { value?: SectionDecision };
    }
  ): void;
  onCommentChange(
    this: ConfirmPageInstance,
    e: {
      currentTarget?: { dataset?: { section?: ReviewSectionKey } };
      detail?: { value?: string };
    }
  ): void;
  onSubmit(this: ConfirmPageInstance): Promise<boolean>;
  onViewSubmittedReadonly(this: ConfirmPageInstance): void;
  _getInnerAudio(this: ConfirmPageInstance): WechatMiniprogram.InnerAudioContext | null;
}

export type ConfirmPageInstance = WechatMiniprogram.Page.Instance<
  ConfirmPageData,
  ConfirmPageCustom
>;

export function createConfirmPageConfig(
  apiClient: GuestConfirmApiClient = guestConfirmApi
): WechatMiniprogram.Page.Options<ConfirmPageData, ConfirmPageCustom> {
  let innerAudio: WechatMiniprogram.InnerAudioContext | null = null;
  let audioReady = false;
  let pendingSeekSec: number | null = null;
  let unloaded = false;
  let isSubmitting = false;
  let submitIdempotencyKey = '';

  return {
    data: {
      token: '',
      viewState: 'loading',
      loadError: '',
      expiredReason: '该确认链接已超过有效期，当前无法继续核对或提交。',
      confirmation: null,
      formattedSubmittedAt: '',
      form: createInitialFormState(),
      errors: { intro: '', chapters: '', audio: '' },
      allSelected: false,
      selectedCount: 0,
      submitting: false,
      audioPlaying: false,
      audioCurrentSec: 0,
      audioDurationSec: 0,
      audioCurrentLabel: '00:00',
      audioDurationLabel: '00:00',
      activeChapterId: '',
      activeChapterTitle: ''
    } as ConfirmPageData,

    async onLoad(query?: PageEntryQuery) {
      unloaded = false;
      isSubmitting = false;
      const token = extractTokenFromQuery(query);
      submitIdempotencyKey = token ? `${token}-${Date.now()}` : '';
      this.setData({ token });
      await this.loadConfirmation(token);
    },

    onHide() {
      // Strictly in-page player: pause when leaving or backgrounding page
      if (innerAudio && this.data.audioPlaying) {
        try {
          innerAudio.pause();
        } catch {
          // Ignore platform pause errors
        }
        this.setData({ audioPlaying: false });
      }
    },

    onUnload() {
      unloaded = true;
      this.destroyAudioPlayer();
    },

    async onRetryLoad() {
      await this.loadConfirmation(this.data.token);
    },

    async loadConfirmation(token: string) {
      this.setData({ viewState: 'loading', loadError: '' });
      try {
        const record = await apiClient.fetchConfirmation(token);
        if (record.status === 'expired' || !record.episode) {
          this.destroyAudioPlayer();
          this.setData({
            confirmation: record,
            viewState: 'expired',
            expiredReason:
              record.expired_reason || '该确认链接已超过有效期，当前无法继续核对或提交。'
          });
          return;
        }

        const durationSec = record.episode.duration_sec || 0;
        this.setData({
          confirmation: record,
          viewState: record.status === 'submitted' ? 'submitted' : 'pending',
          formattedSubmittedAt: formatTimestampLabel(record.submitted_at),
          form: createInitialFormState(),
          errors: { intro: '', chapters: '', audio: '' },
          allSelected: false,
          selectedCount: 0,
          audioPlaying: false,
          audioCurrentSec: 0,
          audioDurationSec: durationSec,
          audioCurrentLabel: formatSeconds(0),
          audioDurationLabel: formatSeconds(durationSec),
          activeChapterId: '',
          activeChapterTitle: ''
        });

        this.initAudioPlayer(record.episode.audio_url);
      } catch (err) {
        const message = err instanceof Error ? err.message : '加载失败，请重试';
        if (message === 'CONFIRMATION_EXPIRED') {
          this.destroyAudioPlayer();
          this.setData({
            confirmation: null,
            viewState: 'expired',
            expiredReason: '该确认链接已超过有效期，当前无法继续核对或提交。'
          });
          return;
        }
        this.setData({
          viewState: 'error',
          loadError: message
        });
      }
    },

    /**
     * Strictly uses page-local InnerAudioContext; never touches global BackgroundAudioManager.
     */
    initAudioPlayer(audioUrl: string) {
      this.destroyAudioPlayer();
      if (unloaded || typeof wx === 'undefined' || typeof wx.createInnerAudioContext !== 'function') {
        return;
      }
      const ctx = wx.createInnerAudioContext();
      innerAudio = ctx;
      audioReady = false;
      pendingSeekSec = null;

      const isActive = () => !unloaded && innerAudio === ctx;

      ctx.src = audioUrl;
      if (typeof ctx.onCanplay === 'function') {
        ctx.onCanplay(() => {
          if (!isActive()) return;
          audioReady = true;
          const reportedDuration = Number(ctx.duration || 0);
          if (Number.isFinite(reportedDuration) && reportedDuration > 0) {
            const rounded = Math.round(reportedDuration);
            if (rounded !== this.data.audioDurationSec) {
              this.setData({
                audioDurationSec: rounded,
                audioDurationLabel: formatSeconds(rounded)
              });
            }
          }
          if (pendingSeekSec !== null) {
            const target = clampSeekSeconds(pendingSeekSec, this.data.audioDurationSec);
            pendingSeekSec = null;
            ctx.seek(target);
          }
        });
      }
      ctx.onPlay(() => {
        if (!isActive()) return;
        this.setData({ audioPlaying: true });
      });
      ctx.onPause(() => {
        if (!isActive()) return;
        this.setData({ audioPlaying: false });
      });
      ctx.onStop(() => {
        if (!isActive()) return;
        this.setData({ audioPlaying: false });
      });
      ctx.onEnded(() => {
        if (!isActive()) return;
        this.setData({
          audioPlaying: false,
          audioCurrentSec: 0,
          audioCurrentLabel: formatSeconds(0)
        });
      });
      ctx.onTimeUpdate(() => {
        if (!isActive()) return;
        const current = Math.floor(ctx.currentTime || 0);
        const matched = findActiveChapter(this.data.confirmation?.episode?.chapters, current);
        this.setData({
          audioCurrentSec: current,
          audioCurrentLabel: formatSeconds(current),
          ...(matched
            ? {
                activeChapterId: matched.id,
                activeChapterTitle: `当前试听：${matched.title}`
              }
            : {})
        });
      });
      ctx.onError(() => {
        if (!isActive()) return;
        audioReady = false;
        pendingSeekSec = null;
        this.setData({ audioPlaying: false });
        if (typeof wx.showToast === 'function') {
          wx.showToast({ title: '音频加载异常，请重试', icon: 'none' });
        }
      });
    },

    destroyAudioPlayer() {
      audioReady = false;
      pendingSeekSec = null;
      if (innerAudio) {
        const ctx = innerAudio;
        innerAudio = null;
        try {
          ctx.stop();
          ctx.destroy();
        } catch {
          // Safe cleanup on page unload
        }
      }
    },

    onTogglePlay() {
      if (!innerAudio) return;
      if (this.data.audioPlaying) {
        innerAudio.pause();
      } else {
        innerAudio.play();
      }
    },

    onSeekAudio(e: { detail?: { value?: number } }) {
      const rawSec = Number(e?.detail?.value ?? 0);
      const sec = clampSeekSeconds(rawSec, this.data.audioDurationSec);
      const matched = findActiveChapter(this.data.confirmation?.episode?.chapters, sec);
      this.setData({
        audioCurrentSec: sec,
        audioCurrentLabel: formatSeconds(sec),
        ...(matched
          ? {
              activeChapterId: matched.id,
              activeChapterTitle: `当前试听：${matched.title}`
            }
          : {})
      });
      if (innerAudio) {
        if (audioReady) {
          innerAudio.seek(sec);
        } else {
          pendingSeekSec = sec;
        }
      }
    },

    onSkipAudio(e: { currentTarget?: { dataset?: { delta?: number | string } } }) {
      const delta = Number(e?.currentTarget?.dataset?.delta ?? 0);
      if (!Number.isFinite(delta) || delta === 0) return;
      const target = clampSeekSeconds(this.data.audioCurrentSec + delta, this.data.audioDurationSec);
      this.onSeekAudio({ detail: { value: target } });
    },

    onTapChapter(e: {
      currentTarget?: { dataset?: { id?: string; start?: number; title?: string } };
    }) {
      const ds = e?.currentTarget?.dataset || {};
      const startSec = clampSeekSeconds(Number(ds.start ?? 0), this.data.audioDurationSec);
      const chapterId = String(ds.id || '');
      const chapterTitle = ds.title ? `当前试听：${ds.title}` : '当前试听：剪辑版全片';

      this.setData({
        activeChapterId: chapterId,
        activeChapterTitle: chapterTitle,
        audioCurrentSec: startSec,
        audioCurrentLabel: formatSeconds(startSec)
      });

      if (innerAudio) {
        if (audioReady) {
          innerAudio.seek(startSec);
        } else {
          pendingSeekSec = startSec;
        }
        innerAudio.play();
      }
    },

    onDecisionChange(e: {
      currentTarget?: { dataset?: { section?: ReviewSectionKey } };
      detail?: { value?: SectionDecision };
    }) {
      const section = e?.currentTarget?.dataset?.section;
      const decision = e?.detail?.value;
      if (!section || !decision) return;

      const nextForm: ConfirmationFormState = {
        ...this.data.form,
        [section]: {
          decision,
          comment: decision === 'approve' ? '' : this.data.form[section].comment
        }
      };

      const nextErrors = { ...this.data.errors, [section]: '' };

      this.setData({
        form: nextForm,
        errors: nextErrors,
        allSelected: areAllSectionsSelected(nextForm),
        selectedCount: countSelected(nextForm)
      });
    },

    onCommentChange(e: {
      currentTarget?: { dataset?: { section?: ReviewSectionKey } };
      detail?: { value?: string };
    }) {
      const section = e?.currentTarget?.dataset?.section;
      if (!section) return;
      const rawValue = String(e?.detail?.value ?? '');
      const nextComment = truncateComment(rawValue, MAX_COMMENT_LENGTH);

      const nextForm: ConfirmationFormState = {
        ...this.data.form,
        [section]: {
          ...this.data.form[section],
          comment: nextComment
        }
      };
      const nextErrors = {
        ...this.data.errors,
        [section]: nextComment.trim().length > 0 ? '' : this.data.errors[section]
      };

      this.setData({
        form: nextForm,
        errors: nextErrors
      });
    },

    async onSubmit(): Promise<boolean> {
      if (this.data.viewState !== 'pending' || this.data.submitting || isSubmitting) {
        return false;
      }

      const validation = validateConfirmationForm(this.data.form);
      if (!validation.valid) {
        this.setData({ errors: validation.errors });
        if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
          wx.showToast({
            title: validation.toastMessage,
            icon: 'none',
            duration: 2500
          });
        }
        if (
          validation.firstInvalidSection &&
          typeof wx !== 'undefined' &&
          typeof wx.pageScrollTo === 'function'
        ) {
          wx.pageScrollTo({
            selector: `#section-${validation.firstInvalidSection}`,
            duration: 250
          });
        }
        return false;
      }

      const payload = buildSubmissionPayload(this.data.form);
      isSubmitting = true;
      this.setData({ submitting: true, errors: { intro: '', chapters: '', audio: '' } });

      try {
        const res = await apiClient.submitConfirmation(this.data.token, payload, {
          idempotencyKey: submitIdempotencyKey
        });
        this.destroyAudioPlayer();
        const updatedRecord: ConfirmationRecord | null = this.data.confirmation
          ? {
              ...this.data.confirmation,
              status: 'submitted',
              submitted_at: res.submitted_at,
              submission: res.submission
            }
          : null;

        isSubmitting = false;
        this.setData({
          submitting: false,
          confirmation: updatedRecord,
          formattedSubmittedAt: formatTimestampLabel(res.submitted_at),
          viewState: 'result',
          audioPlaying: false
        });
        return true;
      } catch (err) {
        isSubmitting = false;
        const msg = err instanceof Error ? err.message : '提交失败，请重试';
        this.setData({ submitting: false });
        if (msg === 'CONFIRMATION_EXPIRED') {
          this.destroyAudioPlayer();
          this.setData({
            viewState: 'expired',
            expiredReason: '该确认链接已超过有效期，当前无法继续核对或提交。'
          });
          return false;
        }
        if (msg === 'CONFIRMATION_ALREADY_SUBMITTED') {
          await this.loadConfirmation(this.data.token);
          return false;
        }
        if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
          wx.showToast({ title: msg, icon: 'none' });
        }
        return false;
      }
    },

    onViewSubmittedReadonly() {
      if (this.data.confirmation && this.data.confirmation.episode) {
        this.setData({ viewState: 'submitted' });
        this.initAudioPlayer(this.data.confirmation.episode.audio_url);
      }
    },

    // Helper exposed for unit tests
    _getInnerAudio(): WechatMiniprogram.InnerAudioContext | null {
      return innerAudio;
    }
  };
}

if (typeof Page === 'function') {
  Page(createConfirmPageConfig());
}
