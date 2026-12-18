export function isGoogleMapsQuotaError(err: unknown): boolean {
  if (!err) return false;
  const parts: string[] = [];

  if (err instanceof Error) {
    parts.push(err.name, err.message);
  }

  if (typeof err === 'object' && err !== null) {
    const record = err as Record<string, unknown>;
    if (record.status !== undefined) parts.push(String(record.status));
    if (record.code !== undefined) parts.push(String(record.code));
    if (record.error && typeof record.error === 'object') {
      const nested = record.error as Record<string, unknown>;
      if (nested.status !== undefined) parts.push(String(nested.status));
      if (nested.code !== undefined) parts.push(String(nested.code));
      if (nested.message !== undefined) parts.push(String(nested.message));
    }
  }

  parts.push(String(err));
  const combined = parts.join(' ').toUpperCase();

  return (
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('OVER_QUERY_LIMIT') ||
    combined.includes('OVERQUOTAMAPERROR') ||
    combined.includes('QUOTAEXCEEDEDERROR') ||
    /\b429\b/.test(combined)
  );
}

export function notifyIfGoogleMapsQuotaError(err: unknown): void {
  if (isGoogleMapsQuotaError(err) && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}
