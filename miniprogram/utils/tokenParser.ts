export interface PageEntryQuery {
  token?: string;
  scene?: string;
}

const SAFE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{4,128}$/;

export function extractTokenFromQuery(query?: PageEntryQuery | null): string {
  if (!query) {
    return '';
  }

  if (typeof query.token === 'string' && query.token.trim().length > 0) {
    const candidate = safeDecode(query.token.trim());
    return SAFE_TOKEN_PATTERN.test(candidate) ? candidate : '';
  }

  if (typeof query.scene === 'string' && query.scene.trim().length > 0) {
    const decoded = safeDecode(query.scene.trim());
    // Support both "token=tok_xxx" / "t=tok_xxx" and raw "tok_xxx" MiniProgram QR scenes
    if (decoded.includes('=')) {
      const pairs = decoded.split('&');
      for (const pair of pairs) {
        const [rawKey, rawVal] = pair.split('=');
        if ((rawKey === 'token' || rawKey === 't') && rawVal) {
          const candidate = rawVal.trim();
          return SAFE_TOKEN_PATTERN.test(candidate) ? candidate : '';
        }
      }
      return '';
    }
    return SAFE_TOKEN_PATTERN.test(decoded) ? decoded : '';
  }

  return '';
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
