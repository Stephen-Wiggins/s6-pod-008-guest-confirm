import {
  ConfirmationRecord,
  ConfirmationSubmissionPayload,
  PodcastEpisodeSummary
} from '../types/confirmation';

const FICTIONAL_EPISODE: PodcastEpisodeSummary = {
  id: '00000000-0000-4000-8000-000000000012',
  title: '第 12 期｜从产线协同到出海交付：制造企业如何搭建数字化供应网络',
  season_episode_label: 'S2 · EP12｜创始人播客栏目',
  guest_display_name: '林致远（虚构嘉宾）',
  guest_company_title: '星航精密智造（虚构企业）· 联合创始人',
  duration_sec: 104,
  audio_url: '/assets/audio/fictional-episode-clip.mp3',
  intro_nodes: [
    {
      name: 'p',
      attrs: { style: 'margin: 0 0 10px 0; line-height: 1.65; color: #2C3A52;' },
      children: [
        {
          type: 'text',
          text: '本期《创始人播客》邀请虚构会员企业代表林致远，围绕「'
        },
        {
          name: 'strong',
          attrs: { style: 'color: #1F2A44; font-weight: 600;' },
          children: [{ type: 'text', text: '多工厂排产协同、海外交付周期压缩与标准化质量追溯' }]
        },
        {
          type: 'text',
          text: '」展开对谈，复盘团队在两年内把交付准时率提升至 96% 的关键做法。'
        }
      ]
    },
    {
      name: 'p',
      attrs: { style: 'margin: 0; line-height: 1.65; color: #2C3A52;' },
      children: [
        {
          type: 'text',
          text: '请重点核对本期文案中的企业简称、头衔表述及案例数据口径；如需微调，可在下方选择「需要修改」并写明具体位置与替换建议。'
        }
      ]
    }
  ],
  chapters: [
    { id: 'ch-1', index: 1, start_sec: 0, time_label: '00:00', title: '开场与嘉宾背景：为什么切入精密部件赛道' },
    { id: 'ch-2', index: 2, start_sec: 34, time_label: '00:34', title: '多工厂协同痛点：从手工表格到订单工位可视化' },
    { id: 'ch-3', index: 3, start_sec: 57, time_label: '00:57', title: '出海交付关键一跃：首批海外订单验收复盘' },
    { id: 'ch-4', index: 4, start_sec: 81, time_label: '01:21', title: '给同行的三条建议：先定交付标准，再上自动化工具' }
  ]
};

function createSeedRecords(): Record<string, ConfirmationRecord> {
  return {
    tok_pending_demo: {
      id: '10000000-0000-4000-8000-000000000001',
      org_id: '20000000-0000-4000-8000-000000000001',
      site_id: '30000000-0000-4000-8000-000000000001',
      created_at: '2026-12-10T09:00:00Z',
      created_by: '40000000-0000-4000-8000-000000000009',
      updated_at: '2026-12-10T09:00:00Z',
      deleted_at: null,
      token: 'tok_pending_demo',
      status: 'pending',
      expires_at: '2026-12-20T23:59:59Z',
      submitted_at: null,
      episode: FICTIONAL_EPISODE,
      submission: null
    },
    tok_submitted_demo: {
      id: '10000000-0000-4000-8000-000000000002',
      org_id: '20000000-0000-4000-8000-000000000001',
      site_id: '30000000-0000-4000-8000-000000000001',
      created_at: '2026-12-08T08:00:00Z',
      created_by: '40000000-0000-4000-8000-000000000009',
      updated_at: '2026-12-09T11:25:00Z',
      deleted_at: null,
      token: 'tok_submitted_demo',
      status: 'submitted',
      expires_at: '2026-12-20T23:59:59Z',
      submitted_at: '2026-12-09T11:25:00Z',
      episode: FICTIONAL_EPISODE,
      submission: {
        intro: {
          decision: 'approve',
          comment: ''
        },
        chapters: {
          decision: 'request_changes',
          comment: '第 3 章标题建议调整为「出海交付复盘：首批海外订单验收中的三个关键节点」。'
        },
        audio: {
          decision: 'approve',
          comment: ''
        }
      }
    },
    tok_expired_demo: {
      id: '10000000-0000-4000-8000-000000000003',
      org_id: '20000000-0000-4000-8000-000000000001',
      site_id: '30000000-0000-4000-8000-000000000001',
      created_at: '2026-11-20T08:00:00Z',
      created_by: '40000000-0000-4000-8000-000000000009',
      updated_at: '2026-11-27T08:00:00Z',
      deleted_at: null,
      token: 'tok_expired_demo',
      status: 'expired',
      expires_at: '2026-11-27T08:00:00Z',
      submitted_at: null,
      expired_reason: '该确认链接已超过有效期，当前无法继续核对或提交。',
      episode: null,
      submission: null
    }
  };
}

let mockStore: Record<string, ConfirmationRecord> = createSeedRecords();

export function resetMockConfirmations(): void {
  mockStore = createSeedRecords();
}

export function getMockConfirmation(token: string): ConfirmationRecord {
  const existing = mockStore[token];
  if (existing) {
    return JSON.parse(JSON.stringify(existing)) as ConfirmationRecord;
  }
  // Unknown/expired token safely falls back to expired view with zero contact details
  return {
    ...JSON.parse(JSON.stringify(mockStore.tok_expired_demo)),
    token,
    expired_reason: '该确认链接已过期或已失效，当前无法继续核对。'
  };
}

export function saveMockSubmission(
  token: string,
  submission: ConfirmationSubmissionPayload
): ConfirmationRecord {
  const record = mockStore[token];
  if (!record) {
    throw new Error('CONFIRMATION_EXPIRED');
  }
  if (record.status === 'expired') {
    throw new Error('CONFIRMATION_EXPIRED');
  }
  if (record.status === 'submitted') {
    throw new Error('CONFIRMATION_ALREADY_SUBMITTED');
  }

  const nowIso = new Date().toISOString();
  record.status = 'submitted';
  record.submitted_at = nowIso;
  record.updated_at = nowIso;
  record.submission = JSON.parse(JSON.stringify(submission));
  return JSON.parse(JSON.stringify(record)) as ConfirmationRecord;
}
