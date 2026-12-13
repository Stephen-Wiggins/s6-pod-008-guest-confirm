export interface RuntimeEnvConfig {
  apiBaseUrl: string;
  useMock: boolean;
  requestTimeoutMs: number;
}

interface HostGlobalData {
  envConfig?: Partial<RuntimeEnvConfig>;
}

function readProcessEnv(key: string): string | undefined {
  const g = globalThis as unknown as { process?: { env?: Record<string, string | undefined> } };
  const val = g.process?.env?.[key];
  return typeof val === 'string' ? val : undefined;
}

function readHostAppEnv(): Partial<RuntimeEnvConfig> | undefined {
  const g = globalThis as unknown as { getApp?: () => { globalData?: HostGlobalData } | undefined };
  if (typeof g.getApp !== 'function') {
    return undefined;
  }
  try {
    return g.getApp()?.globalData?.envConfig;
  } catch {
    return undefined;
  }
}

/**
 * Resolution priority:
 * 1. Build-time / Node environment variables (MINI_API_BASE_URL, MINI_USE_MOCK)
 * 2. WeChat Mini Program host App globalData.envConfig (injected by S3-MINI shell per envVersion)
 * 3. Safe local mock fallback (useMock: true, apiBaseUrl: '')
 */
export function getEnvConfig(): RuntimeEnvConfig {
  const hostEnv = readHostAppEnv();
  const rawBase = readProcessEnv('MINI_API_BASE_URL') ?? hostEnv?.apiBaseUrl ?? '';
  const rawUseMock = readProcessEnv('MINI_USE_MOCK');
  const useMock =
    rawUseMock !== undefined
      ? rawUseMock.toLowerCase() !== 'false'
      : hostEnv?.useMock !== undefined
        ? Boolean(hostEnv.useMock)
        : true;
  const timeoutMs =
    typeof hostEnv?.requestTimeoutMs === 'number' && hostEnv.requestTimeoutMs > 0
      ? hostEnv.requestTimeoutMs
      : 15000;

  return {
    apiBaseUrl: String(rawBase).replace(/\/+$/, ''),
    useMock,
    requestTimeoutMs: timeoutMs
  };
}
