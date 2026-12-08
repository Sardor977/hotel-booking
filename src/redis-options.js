export function createOptionalRedisOptions(url) {
  return {
    url,
    socket: {
      connectTimeout: 1_000,
      // Redis is an optional cache; bound startup retries so the API can start without it.
      reconnectStrategy: retries => retries < 1 ? 250 : false,
    },
  };
}
