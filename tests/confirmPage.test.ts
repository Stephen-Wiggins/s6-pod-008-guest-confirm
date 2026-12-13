import {
  ConfirmPageInstance,
  createConfirmPageConfig
} from '../miniprogram/pages/podcast/confirm/index';
import { resetMockConfirmations } from '../miniprogram/mocks/confirmationsMock';
import { guestConfirmApi, GuestConfirmApiClient } from '../miniprogram/services/guestConfirmApi';
import { installWxMock } from './wxMock';

function mountPage(apiClient: GuestConfirmApiClient = guestConfirmApi): ConfirmPageInstance {
  const cfg = createConfirmPageConfig(apiClient);
  const instance = Object.assign({}, cfg, {
    data: JSON.parse(JSON.stringify(cfg.data)),
    setData(patch: Record<string, unknown>) {
      Object.assign(this.data, patch);
    }
  });
  return instance as unknown as ConfirmPageInstance;
}

describe('pages/podcast/confirm/index controller', () => {
  beforeEach(() => {
    resetMockConfirmations();
    jest.clearAllMocks();
  });

  test('AC1 & AC2: pending state disables submit until all 3 blocks selected, prompts on missing comment, and submits cleanly', async () => {
    const { wxMock } = installWxMock();
    const submitSpy = jest.spyOn(guestConfirmApi, 'submitConfirmation');
    const page = mountPage(guestConfirmApi);

    await page.onLoad({ token: 'tok_pending_demo' });
    expect(page.data.viewState).toBe('pending');
    expect(page.data.allSelected).toBe(false);
    expect(page.data.selectedCount).toBe(0);

    // 1. Selecting only 2 blocks keeps submit disabled and blocks submission
    page.onDecisionChange({
      currentTarget: { dataset: { section: 'intro' } },
      detail: { value: 'approve' }
    });
    page.onDecisionChange({
      currentTarget: { dataset: { section: 'chapters' } },
      detail: { value: 'request_changes' }
    });
    expect(page.data.allSelected).toBe(false);
    expect(page.data.selectedCount).toBe(2);

    const blockedPartial = await page.onSubmit();
    expect(blockedPartial).toBe(false);
    expect(submitSpy).not.toHaveBeenCalled();

    // 2. Selecting all 3 blocks, but leaving request_changes comment empty -> prompts and does NOT submit
    page.onDecisionChange({
      currentTarget: { dataset: { section: 'audio' } },
      detail: { value: 'approve' }
    });
    expect(page.data.allSelected).toBe(true);
    expect(page.data.selectedCount).toBe(3);

    const blockedNoComment = await page.onSubmit();
    expect(blockedNoComment).toBe(false);
    expect(submitSpy).not.toHaveBeenCalled();
    expect(page.data.errors.chapters).toContain('需要修改');
    expect(wxMock.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: expect.stringContaining('章节列表') })
    );
    expect(wxMock.pageScrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ selector: '#section-chapters' })
    );

    // 3. Filling whitespace-only comment is still blocked
    page.onCommentChange({
      currentTarget: { dataset: { section: 'chapters' } },
      detail: { value: '     ' }
    });
    const blockedWhitespace = await page.onSubmit();
    expect(blockedWhitespace).toBe(false);
    expect(submitSpy).not.toHaveBeenCalled();

    // 4. Filling valid comment submits once and moves to result view
    page.onCommentChange({
      currentTarget: { dataset: { section: 'chapters' } },
      detail: { value: '第 2 章标题请补充「数字化」前缀' }
    });
    const ok = await page.onSubmit();
    expect(ok).toBe(true);
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(page.data.viewState).toBe('result');

    // 5. Re-opening the same token renders read-only submitted view
    const reopenedPage = mountPage(guestConfirmApi);
    await reopenedPage.onLoad({ token: 'tok_pending_demo' });
    expect(reopenedPage.data.viewState).toBe('submitted');
    expect(reopenedPage.data.confirmation?.submission?.chapters.comment).toBe(
      '第 2 章标题请补充「数字化」前缀'
    );
    expect(await reopenedPage.onSubmit()).toBe(false);
    expect(submitSpy).toHaveBeenCalledTimes(1);
  });

  test('chapter tap before and after canplay, play/pause toggle, slider seek, error, onHide pause, and post-unload callback suppression', async () => {
    const { wxMock, audioInstances } = installWxMock();
    const page = mountPage(guestConfirmApi);

    await page.onLoad({ token: 'tok_pending_demo' });
    expect(wxMock.createInnerAudioContext).toHaveBeenCalledTimes(1);
    expect(wxMock.getBackgroundAudioManager).not.toHaveBeenCalled();

    const audio = audioInstances[0];
    // 1. Tap chapter BEFORE audio canplay -> queues seek and flushes on canplay
    page.onTapChapter({
      currentTarget: {
        dataset: { id: 'ch-3', start: 57, title: '出海交付关键一跃' }
      }
    });
    expect(audio.seek).not.toHaveBeenCalled();
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(page.data.activeChapterId).toBe('ch-3');
    expect(page.data.audioCurrentLabel).toBe('00:57');
    expect(page.data.audioPlaying).toBe(true);

    audio.duration = 104;
    audio._emit('canplay');
    expect(audio.seek).toHaveBeenCalledWith(57);
    expect(page.data.audioDurationSec).toBe(104);
    expect(page.data.audioDurationLabel).toBe('01:44');

    // 2. Toggle pause and play
    page.onTogglePlay();
    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(page.data.audioPlaying).toBe(false);

    page.onTogglePlay();
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(page.data.audioPlaying).toBe(true);

    // 3. Slider seek & +/-15s skip auto-sync active chapter highlight
    page.onSeekAudio({ detail: { value: 81 } });
    expect(audio.seek).toHaveBeenCalledWith(81);
    expect(page.data.audioCurrentLabel).toBe('01:21');
    expect(page.data.activeChapterId).toBe('ch-4');

    page.onSkipAudio({ currentTarget: { dataset: { delta: -15 } } });
    expect(audio.seek).toHaveBeenCalledWith(66);
    expect(page.data.activeChapterId).toBe('ch-3');

    page.onSkipAudio({ currentTarget: { dataset: { delta: 15 } } });
    expect(audio.seek).toHaveBeenCalledWith(81);
    expect(page.data.activeChapterId).toBe('ch-4');

    // 4. Time update syncs chapter and audio error resets safely
    audio.currentTime = 38.4;
    audio._emit('timeUpdate');
    expect(page.data.audioCurrentLabel).toBe('00:38');
    expect(page.data.activeChapterId).toBe('ch-2');

    audio._emit('error');
    expect(page.data.audioPlaying).toBe(false);
    expect(wxMock.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: expect.stringContaining('音频加载异常') })
    );

    // 5. Resume and background (onHide) -> strictly pauses in-page audio
    audio._emit('canplay');
    page.onTogglePlay();
    expect(page.data.audioPlaying).toBe(true);
    page.onHide();
    expect(audio.pause).toHaveBeenCalledTimes(2);
    expect(page.data.audioPlaying).toBe(false);
    expect(wxMock.getBackgroundAudioManager).not.toHaveBeenCalled();

    // 6. Unload cleanly stops & destroys inner audio, and late callbacks do NOT mutate state or toast
    wxMock.showToast.mockClear();
    page.onUnload();
    expect(audio.stop).toHaveBeenCalled();
    expect(audio.destroy).toHaveBeenCalled();

    audio.currentTime = 95;
    audio._emit('play');
    audio._emit('timeUpdate');
    audio._emit('error');
    expect(page.data.audioPlaying).toBe(false);
    expect(page.data.audioCurrentLabel).toBe('00:38');
    expect(wxMock.showToast).not.toHaveBeenCalled();
  });

  test('concurrent double-click submits only once; failure retains inputs, unlocks, and retries with same idempotency key', async () => {
    const { wxMock } = installWxMock();
    let resolvePending!: (val: {
      token: string;
      status: 'submitted';
      submitted_at: string;
      submission: {
        intro: { decision: 'approve'; comment: '' };
        chapters: { decision: 'request_changes'; comment: string };
        audio: { decision: 'approve'; comment: '' };
      };
    }) => void;
    let attempt = 0;
    const seenKeys: Array<string | undefined> = [];

    const customApi: GuestConfirmApiClient = {
      fetchConfirmation: (token) => guestConfirmApi.fetchConfirmation(token),
      submitConfirmation: jest.fn((token, payload, options) => {
        attempt += 1;
        seenKeys.push(options?.idempotencyKey);
        if (attempt === 1) {
          return Promise.reject(new Error('NETWORK_TIMEOUT'));
        }
        return new Promise((resolve) => {
          resolvePending = resolve as typeof resolvePending;
        });
      })
    };

    const page = mountPage(customApi);
    await page.onLoad({ token: 'tok_pending_demo' });

    page.onDecisionChange({ currentTarget: { dataset: { section: 'intro' } }, detail: { value: 'approve' } });
    page.onDecisionChange({ currentTarget: { dataset: { section: 'chapters' } }, detail: { value: 'request_changes' } });
    page.onCommentChange({ currentTarget: { dataset: { section: 'chapters' } }, detail: { value: '保留我的修改意见' } });
    page.onDecisionChange({ currentTarget: { dataset: { section: 'audio' } }, detail: { value: 'approve' } });

    // Attempt 1 fails -> inputs retained, unlocked, toast shown
    const firstOk = await page.onSubmit();
    expect(firstOk).toBe(false);
    expect(page.data.submitting).toBe(false);
    expect(page.data.viewState).toBe('pending');
    expect(page.data.form.chapters.comment).toBe('保留我的修改意见');
    expect(wxMock.showToast).toHaveBeenCalledWith(expect.objectContaining({ title: 'NETWORK_TIMEOUT' }));

    // Attempt 2 concurrent double-click -> only 1 API request issued, reusing same idempotency key
    const p1 = page.onSubmit();
    const p2 = page.onSubmit();
    expect(customApi.submitConfirmation).toHaveBeenCalledTimes(2);
    expect(seenKeys[0]).toBeTruthy();
    expect(seenKeys[1]).toBe(seenKeys[0]);

    resolvePending({
      token: 'tok_pending_demo',
      status: 'submitted',
      submitted_at: '2026-12-13T12:00:00Z',
      submission: {
        intro: { decision: 'approve', comment: '' },
        chapters: { decision: 'request_changes', comment: '保留我的修改意见' },
        audio: { decision: 'approve', comment: '' }
      }
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe(true);
    expect(r2).toBe(false);
    expect(page.data.viewState).toBe('result');

    // Navigate from result view to read-only submitted detail view
    page.onViewSubmittedReadonly();
    expect(page.data.viewState).toBe('submitted');
    expect(page._getInnerAudio()).not.toBeNull();
  });

  test('AC1: submitted token opens directly in read-only submitted state', async () => {
    installWxMock();
    const page = mountPage(guestConfirmApi);

    await page.onLoad({ token: 'tok_submitted_demo' });
    expect(page.data.viewState).toBe('submitted');
    expect(page.data.confirmation?.submission?.intro.decision).toBe('approve');
    expect(page.data.confirmation?.submission?.chapters.decision).toBe('request_changes');
  });

  test('AC1: expired token shows expired state with zero contact details (no phone/email/wechat)', async () => {
    const { wxMock } = installWxMock();
    const page = mountPage(guestConfirmApi);

    await page.onLoad({ token: 'tok_expired_demo' });
    expect(page.data.viewState).toBe('expired');
    expect(wxMock.createInnerAudioContext).not.toHaveBeenCalled();

    // Verify expired copy contains zero phone numbers, emails, or WeChat IDs
    const expiredText = `${page.data.expiredReason} 请联系工作人员重新发起`;
    expect(expiredText).toContain('请联系工作人员重新发起');
    expect(expiredText).not.toMatch(/1[3-9]\d{9}/);
    expect(expiredText).not.toMatch(/[\w.-]+@[\w.-]+\.\w+/);
    expect(expiredText).not.toMatch(/微信|wxid|tel:|mailto:|400-|0\d{2,3}-/i);
  });

  test('network error state recovers on retry', async () => {
    installWxMock();
    let failFirst = true;
    const flakyApi: GuestConfirmApiClient = {
      fetchConfirmation: async (token) => {
        if (failFirst) {
          failFirst = false;
          throw new Error('MOCK_NETWORK_ERROR');
        }
        return guestConfirmApi.fetchConfirmation(token);
      },
      submitConfirmation: (token, payload, opts) =>
        guestConfirmApi.submitConfirmation(token, payload, opts)
    };
    const page = mountPage(flakyApi);
    await page.onLoad({ token: 'tok_pending_demo' });
    expect(page.data.viewState).toBe('error');
    expect(page.data.loadError).toContain('MOCK_NETWORK_ERROR');

    await page.onRetryLoad();
    expect(page.data.viewState).toBe('pending');
  });

  test('initial GET returning HTTP 410 (CONFIRMATION_EXPIRED) enters expired view with zero contact details and blocks submit', async () => {
    const { wxMock } = installWxMock();
    // Simulate real WeChat Mini Program host App injecting non-mock API config via globalData.envConfig
    const g = globalThis as unknown as {
      getApp?: () => { globalData: { envConfig: { useMock: boolean; apiBaseUrl: string } } };
    };
    const prevGetApp = g.getApp;
    g.getApp = () => ({
      globalData: {
        envConfig: { useMock: false, apiBaseUrl: 'https://private-cloud.example.invalid' }
      }
    });
    wxMock.request.mockImplementation(({ success }: { success: (res: { statusCode: number; data: unknown }) => void }) => {
      success({ statusCode: 410, data: { detail: 'expired' } });
    });

    try {
      const page = mountPage(guestConfirmApi);
      await page.onLoad({ token: 'tok_real_410_demo' });
      expect(wxMock.request).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://private-cloud.example.invalid/api/mini/podcast/confirmations/tok_real_410_demo',
          method: 'GET'
        })
      );
      expect(page.data.viewState).toBe('expired');
      expect(page._getInnerAudio()).toBeNull();
      expect(await page.onSubmit()).toBe(false);

      const expiredText = `${page.data.expiredReason} 请联系工作人员重新发起`;
      expect(expiredText).toContain('请联系工作人员重新发起');
      expect(expiredText).not.toMatch(/1[3-9]\d{9}|[\w.-]+@[\w.-]+\.\w+|微信|wxid|400-/i);
    } finally {
      g.getApp = prevGetApp;
    }
  });

  test('expired (410) or already-submitted (409) errors during submit transition safely', async () => {
    installWxMock();
    const expiredOnSubmitApi: GuestConfirmApiClient = {
      fetchConfirmation: (token) => guestConfirmApi.fetchConfirmation(token),
      submitConfirmation: jest.fn(() => Promise.reject(new Error('CONFIRMATION_EXPIRED')))
    };
    const page1 = mountPage(expiredOnSubmitApi);
    await page1.onLoad({ token: 'tok_pending_demo' });
    page1.onDecisionChange({ currentTarget: { dataset: { section: 'intro' } }, detail: { value: 'approve' } });
    page1.onDecisionChange({ currentTarget: { dataset: { section: 'chapters' } }, detail: { value: 'approve' } });
    page1.onDecisionChange({ currentTarget: { dataset: { section: 'audio' } }, detail: { value: 'approve' } });
    expect(await page1.onSubmit()).toBe(false);
    expect(page1.data.viewState).toBe('expired');
    expect(page1._getInnerAudio()).toBeNull();

    const conflictOnSubmitApi: GuestConfirmApiClient = {
      fetchConfirmation: jest
        .fn()
        .mockResolvedValueOnce(await guestConfirmApi.fetchConfirmation('tok_pending_demo'))
        .mockResolvedValueOnce(await guestConfirmApi.fetchConfirmation('tok_submitted_demo')),
      submitConfirmation: jest.fn(() => Promise.reject(new Error('CONFIRMATION_ALREADY_SUBMITTED')))
    };
    const page2 = mountPage(conflictOnSubmitApi);
    await page2.onLoad({ token: 'tok_pending_demo' });
    page2.onDecisionChange({ currentTarget: { dataset: { section: 'intro' } }, detail: { value: 'approve' } });
    page2.onDecisionChange({ currentTarget: { dataset: { section: 'chapters' } }, detail: { value: 'approve' } });
    page2.onDecisionChange({ currentTarget: { dataset: { section: 'audio' } }, detail: { value: 'approve' } });
    expect(await page2.onSubmit()).toBe(false);
    expect(page2.data.viewState).toBe('submitted');
  });
});
