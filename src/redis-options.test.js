import { describe, expect, it } from 'vitest';
import { createOptionalRedisOptions } from './redis-options.js';

describe('optional Redis connection settings', () => {
  it('bounds connection retries so Redis cannot block API startup', () => {
    const options = createOptionalRedisOptions('redis://127.0.0.1:6379');

    expect(options.url).toBe('redis://127.0.0.1:6379');
    expect(options.socket.connectTimeout).toBe(1_000);
    expect(options.socket.reconnectStrategy(0)).toBe(250);
    expect(options.socket.reconnectStrategy(1)).toBe(false);
  });
});
