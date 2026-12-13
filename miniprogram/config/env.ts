export interface RuntimeEnvConfig {
  apiBaseUrl: string;
  useMock: boolean;
  requestTimeoutMs: number;
}

function readProcessEnv(key: string): string | undefined {
  const g = globalThis as unknown as { process?: { env?: Record<string, string | undefined> } };
  const val = g.process?.env?.[key];
  return typeof val === 'string' ? val : undefined;
}

export function getEnvConfig(): RuntimeEnvConfig {
  const rawBase = readProcessEnv('MINI_API_BASE_URL') || '';
  const rawUseMock = readProcessEnv('MINI_USE_MOCK');
  const useMock = rawUseMock ? rawUseMock.toLowerCase() !== 'false' : true;

  return {
    apiBaseUrl: rawBase.replace(/\/+$/, ''),
    useMock,
    requestTimeoutMs: 15000
  };
}
