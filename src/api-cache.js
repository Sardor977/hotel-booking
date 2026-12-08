export class AvailabilityCache {
  constructor(redis, stats, { ttlSeconds = 30 } = {}) {
    this.redis = redis;
    this.stats = stats;
    this.ttlSeconds = ttlSeconds;
    this.versionKey = 'availability:version';
  }

  async rotateVersion() {
    if (this.redis?.isOpen) await this.redis.incr(this.versionKey);
  }

  async getOrLoad({ checkIn, checkOut }, loader) {
    this.stats.increment('searches');
    let key;
    try {
      if (!this.redis?.isOpen) throw new Error('Redis is not connected');
      const version = await this.redis.get(this.versionKey) ?? '0';
      key = `availability:v${version}:${checkIn}:${checkOut}`;
      const cached = await this.redis.get(key);
      if (cached !== null) {
        this.stats.increment('cacheHits');
        return JSON.parse(cached);
      }
    } catch (error) {
      console.warn('Availability cache read failed; using PostgreSQL:', error.message);
    }

    this.stats.increment('cacheMisses');
    const rows = await loader();
    if (key && this.redis?.isOpen) {
      try { await this.redis.set(key, JSON.stringify(rows), { EX: this.ttlSeconds }); }
      catch (error) { console.warn('Availability cache write failed:', error.message); }
    }
    return rows;
  }

  async invalidate() {
    if (!this.redis?.isOpen) throw new Error('Redis is not connected; cache version was not advanced.');
    await this.redis.incr(this.versionKey);
  }
}
