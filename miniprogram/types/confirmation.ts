export type ConfirmationStatus = 'pending' | 'submitted' | 'expired';

export type ReviewSectionKey = 'intro' | 'chapters' | 'audio';

export type SectionDecision = 'approve' | 'request_changes';

export interface AuditEntity {
  id: string; // UUID
  org_id: string;
  site_id: string;
  created_at: string;
  created_by: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface RichTextNode {
  name: string;
  attrs?: Record<string, string>;
  children?: Array<RichTextNode | { type: 'text'; text: string }>;
}

export interface EpisodeChapter {
  id: string;
  index: number;
  start_sec: number;
  time_label: string; // mm:ss
  title: string;
}

export interface PodcastEpisodeSummary {
  id: string;
  title: string;
  season_episode_label: string;
  guest_display_name: string;
  guest_company_title: string;
  duration_sec: number;
  audio_url: string;
  intro_nodes: RichTextNode[];
  chapters: EpisodeChapter[];
}

export interface SectionReviewInput {
  decision: SectionDecision | null;
  comment: string;
}

export type ConfirmationFormState = Record<ReviewSectionKey, SectionReviewInput>;

export interface SubmittedSectionReview {
  decision: SectionDecision;
  comment: string;
}

export interface ConfirmationSubmissionPayload {
  intro: SubmittedSectionReview;
  chapters: SubmittedSectionReview;
  audio: SubmittedSectionReview;
}

export interface ConfirmationRecord extends AuditEntity {
  token: string;
  status: ConfirmationStatus;
  expires_at: string;
  submitted_at: string | null;
  expired_reason?: string;
  episode: PodcastEpisodeSummary | null;
  submission: ConfirmationSubmissionPayload | null;
}

export interface SubmitConfirmationResponse {
  token: string;
  status: 'submitted';
  submitted_at: string;
  submission: ConfirmationSubmissionPayload;
}
