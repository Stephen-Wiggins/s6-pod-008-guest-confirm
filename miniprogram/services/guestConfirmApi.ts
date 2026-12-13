import { getEnvConfig } from '../config/env';
import {
  getMockConfirmation,
  saveMockSubmission
} from '../mocks/confirmationsMock';
import {
  ConfirmationRecord,
  ConfirmationSubmissionPayload,
  SubmitConfirmationResponse
} from '../types/confirmation';

export interface SubmitConfirmationOptions {
  idempotencyKey?: string;
}

export interface GuestConfirmApiClient {
  fetchConfirmation(token: string): Promise<ConfirmationRecord>;
  submitConfirmation(
    token: string,
    payload: ConfirmationSubmissionPayload,
    options?: SubmitConfirmationOptions
  ): Promise<SubmitConfirmationResponse>;
}

function requestViaWx<T>(
  method: 'GET' | 'POST',
  path: string,
  data?: unknown,
  extraHeaders?: Record<string, string>
): Promise<T> {
  const env = getEnvConfig();
  return new Promise<T>((resolve, reject) => {
    wx.request({
      url: `${env.apiBaseUrl}${path}`,
      method,
      data: data as WechatMiniprogram.IAnyObject | undefined,
      timeout: env.requestTimeoutMs,
      header: {
        'Content-Type': 'application/json',
        ...(extraHeaders || {})
      },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data as T);
        } else if (res.statusCode === 410) {
          reject(new Error('CONFIRMATION_EXPIRED'));
        } else if (res.statusCode === 409) {
          reject(new Error('CONFIRMATION_ALREADY_SUBMITTED'));
        } else {
          reject(new Error(`HTTP_${res.statusCode}`));
        }
      },
      fail(err) {
        reject(new Error(err.errMsg || 'NETWORK_ERROR'));
      }
    });
  });
}

export const guestConfirmApi: GuestConfirmApiClient = {
  async fetchConfirmation(token: string): Promise<ConfirmationRecord> {
    if (!token) {
      return getMockConfirmation('tok_expired_demo');
    }
    if (token === 'tok_error_demo') {
      throw new Error('MOCK_NETWORK_ERROR');
    }
    const env = getEnvConfig();
    if (env.useMock || !env.apiBaseUrl) {
      return getMockConfirmation(token);
    }
    return requestViaWx<ConfirmationRecord>(
      'GET',
      `/api/mini/podcast/confirmations/${encodeURIComponent(token)}`
    );
  },

  async submitConfirmation(
    token: string,
    payload: ConfirmationSubmissionPayload,
    options?: SubmitConfirmationOptions
  ): Promise<SubmitConfirmationResponse> {
    const env = getEnvConfig();
    if (env.useMock || !env.apiBaseUrl) {
      const updated = saveMockSubmission(token, payload);
      return {
        token: updated.token,
        status: 'submitted',
        submitted_at: updated.submitted_at!,
        submission: updated.submission!
      };
    }
    const headers: Record<string, string> = {};
    if (options?.idempotencyKey) {
      headers['X-Idempotency-Key'] = options.idempotencyKey;
    }
    return requestViaWx<SubmitConfirmationResponse>(
      'POST',
      `/api/mini/podcast/confirmations/${encodeURIComponent(token)}`,
      payload,
      headers
    );
  }
};
