import fetch from 'node-fetch';

import { TooManyRequestsError } from 'errors/apps-sdk-error';
import { fetchWrapper } from 'utils/fetch-wrapper';

jest.mock('node-fetch');

const mock429 = (headers: Record<string, string>) =>
  (fetch as unknown as jest.Mock).mockResolvedValue({
    status: 429,
    headers: { get: (k: string) => headers[k.toLowerCase()] ?? null },
  });

const catchError = async (): Promise<TooManyRequestsError> => {
  try {
    await fetchWrapper('http://x');
  } catch (e) {
    return e as TooManyRequestsError;
  }
  throw new Error('expected fetchWrapper to throw');
};

describe('fetchWrapper 429 handling', () => {
  it('exposes retryAfter in seconds from a numeric Retry-After header', async () => {
    mock429({ 'retry-after': '13' });
    const err = await catchError();
    expect(err).toBeInstanceOf(TooManyRequestsError);
    expect(err.retryAfter).toBe(13);
  });

  it('parses an HTTP-date Retry-After header', async () => {
    mock429({ 'retry-after': new Date(Date.now() + 10_000).toUTCString() });
    const err = await catchError();
    expect(err.retryAfter).toBeGreaterThanOrEqual(8);
    expect(err.retryAfter).toBeLessThanOrEqual(10);
  });

  it('leaves retryAfter undefined when the header is missing or invalid', async () => {
    mock429({});
    expect((await catchError()).retryAfter).toBeUndefined();
    mock429({ 'retry-after': 'garbage' });
    expect((await catchError()).retryAfter).toBeUndefined();
  });
});
