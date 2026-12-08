export class Stats {
  #counts = {
    searches: 0, databaseQueries: 0, cacheHits: 0, cacheMisses: 0,
    notificationsAccepted: 0, notificationsRejected: 0,
    notificationsCompleted: 0, notificationsFailed: 0,
  };

  increment(name, amount = 1) {
    if (Object.hasOwn(this.#counts, name)) this.#counts[name] += amount;
  }

  snapshot(extra = {}) { return { ...this.#counts, ...extra }; }
}
