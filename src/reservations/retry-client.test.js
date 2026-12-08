import { describe, expect, it, vi } from 'vitest';
import { retryBooking } from './retry-client.js';

describe('retryBooking', () => {
  it('retries a 503 with full jitter and returns the successful response', async () => {
    const sendAttempt = vi.fn()
      .mockResolvedValueOnce({ status: 503, attempt: 1 })
      .mockResolvedValueOnce({ status: 201, attempt: 2 });
    const sleep = vi.fn().mockResolvedValue(undefined);

    const response = await retryBooking(sendAttempt, {
      random: () => 0.5,
      sleep,
      now: () => 0,
      deadlineMs: 10_000,
    });

    expect(response).toEqual({ status: 201, attempt: 2 });
    expect(sendAttempt).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(50);
  });

  it('returns client errors without retrying', async () => {
    const sendAttempt = vi.fn().mockResolvedValue({ status: 422 });
    const response = await retryBooking(sendAttempt, { sleep: vi.fn() });
    expect(response.status).toBe(422);
    expect(sendAttempt).toHaveBeenCalledTimes(1);
  });

  it('retries a transient fetch failure but propagates other errors', async () => {
    const sendAttempt = vi.fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ status: 201 });
    const response = await retryBooking(sendAttempt, { random: () => 0, sleep: vi.fn() });
    expect(response.status).toBe(201);
    expect(sendAttempt).toHaveBeenCalledTimes(2);

    await expect(retryBooking(() => { throw new Error('programming error'); }))
      .rejects.toThrow('programming error');
  });

  it('uses the documented 3.2 second retry ceiling', async () => {
    const sendAttempt = vi.fn().mockResolvedValue({ status: 503 });
    const sleep = vi.fn().mockResolvedValue(undefined);
    let current = 0;
    const now = () => current;
    sleep.mockImplementation(async delay => { current += delay; });

    await retryBooking(sendAttempt, {
      deadlineMs: 10_000,
      baseDelayMs: 100,
      maxDelayMs: 3_200,
      random: () => 0.999,
      now,
      sleep,
    });

    expect(sleep.mock.calls.map(([delay]) => delay)).toEqual([99, 199, 399, 799, 1598, 3196, 3196]);
  });
});
