export interface PageEntryQuery {
  token?: string;
  scene?: string;
}

const SAFE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{4,128}$/;

export function extractTokenFromQuery(query?: PageEntryQuery | null): string {
  if (!query) {
    return '';
  }

  // Explicit token takes precedence; if explicitly provided but malformed, do not silently fall back to scene.
  if (typeof query.token === 'string' && query.token.trim().length > 0) {
    const candidate = safeDecodeRecursive(query.token.trim());
    return SAFE_TOKEN_PATTERN.test(candidate) ? candidate : '';
  }

  if (typeof query.scene === 'string' && query.scene.trim().length > 0) {
    const decoded = safeDecodeRecursive(query.scene.trim());
    // Support both "token=tok_xxx" / "t=tok_xxx" and raw "tok_xxx" MiniProgram QR scenes
    if (decoded.includes('=')) {
      const pairs = decoded.split('&');
      for (const pair of pairs) {
        const eqIdx = pair.indexOf('=');
        if (eqIdx <= 0) continue;
        const rawKey = pair.slice(0, eqIdx).trim();
        const rawVal = pair.slice(eqIdx + 1).trim();
        if ((rawKey === 'token' || rawKey === 't') && rawVal) {
          const candidate = safeDecodeRecursive(rawVal);
          return SAFE_TOKEN_PATTERN.test(candidate) ? candidate : '';
        }
      }
      return '';
    }
    return SAFE_TOKEN_PATTERN.test(decoded) ? decoded : '';
  }

  return '';
}

function safeDecodeRecursive(value: string, maxPasses = 2): string {
  let current = value;
  for (let i = 0; i < maxPasses; i += 1) {
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) {
        break;
      }
      current = decoded;
    } catch {
      return current;
    }
  }
  return current.trim();
}
