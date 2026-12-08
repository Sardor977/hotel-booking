const TRANSIENT_CODES = new Set([
  'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EAI_AGAIN', 'ENETUNREACH',
  'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'ERR_NETWORK',
]);

function isTransientTransport(error) {
  return error instanceof TypeError || error?.name === 'AbortError' || TRANSIENT_CODES.has(error?.code);
}

/** Retry only transient transport failures and 5xx responses within one monotonic deadline. */
export async function retryBooking(sendAttempt, {
  deadlineMs = 10_000,
  baseDelayMs = 100,
  maxDelayMs = 3_200,
  random = Math.random,
  now = () => performance.now(),
  sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
} = {}) {
  const deadline = now() + Math.max(0, deadlineMs);
  let attempt = 0;
  let lastResponse;

  while (true) {
    const remaining = deadline - now();
    if (remaining <= 0) {
      if (lastResponse) return lastResponse;
      throw new Error('Retry deadline reached.');
    }

    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Retry deadline reached.'));
      }, remaining);
    });

    try {
      const response = await Promise.race([
        Promise.resolve().then(() => sendAttempt({ signal: controller.signal })),
        timeout,
      ]);
      if (response.status < 500 || response.status > 599) return response;
      lastResponse = response;
    } catch (error) {
      if (!isTransientTransport(error)) throw error;
      if (now() >= deadline) throw error;
    } finally {
      clearTimeout(timer);
    }

    const ceiling = Math.min(maxDelayMs, baseDelayMs * (2 ** attempt));
    const jitter = Math.max(0, Math.min(0.999999999, Number(random()) || 0));
    const delay = Math.floor(jitter * ceiling);
    if (now() + delay >= deadline) {
      if (lastResponse) return lastResponse;
      throw new Error('Retry deadline reached.');
    }
    await sleep(delay);
    attempt += 1;
  }
}
