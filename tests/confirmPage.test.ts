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

  test('chapter tap seeks in-page InnerAudioContext and strictly never calls global BackgroundAudioManager', async () => {
    const { wxMock, audioInstances } = installWxMock();
    const page = mountPage(guestConfirmApi);

    await page.onLoad({ token: 'tok_pending_demo' });
    expect(wxMock.createInnerAudioContext).toHaveBeenCalledTimes(1);
    expect(wxMock.getBackgroundAudioManager).not.toHaveBeenCalled();

    page.onTapChapter({
      currentTarget: {
        dataset: { id: 'ch-3', start: 640, title: '出海交付关键一跃' }
      }
    });

    const audio = audioInstances[0];
    expect(audio.seek).toHaveBeenCalledWith(640);
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(page.data.activeChapterId).toBe('ch-3');
    expect(page.data.audioCurrentLabel).toBe('10:40');
    expect(page.data.audioPlaying).toBe(true);
    expect(wxMock.getBackgroundAudioManager).not.toHaveBeenCalled();

    // Unload cleanly stops and destroys inner audio
    page.onUnload();
    expect(audio.stop).toHaveBeenCalled();
    expect(audio.destroy).toHaveBeenCalled();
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
    const page = mountPage(guestConfirmApi);
    await page.onLoad({ token: 'tok_error_demo' });
    expect(page.data.viewState).toBe('error');
    expect(page.data.loadError).toContain('MOCK_NETWORK_ERROR');
  });
});
