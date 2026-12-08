export class QueuedNotificationSender {
  constructor(sender, stats, { capacity = 100, workers = 1 } = {}) {
    this.sender = sender;
    this.stats = stats;
    this.capacity = Math.max(1, capacity);
    this.workerCount = Math.max(1, workers);
    this.queue = [];
    this.waiters = [];
    this.accepting = true;
    this.active = 0;
    this.workers = Array.from({ length: this.workerCount }, () => this.#runWorker());
  }

  async sendConfirmation(reservation) {
    if (!this.accepting || this.queue.length >= this.capacity) {
      this.stats.increment('notificationsRejected');
      return { accepted: false };
    }
    this.queue.push(reservation);
    this.stats.increment('notificationsAccepted');
    this.#wakeWorkers();
    return { accepted: true };
  }

  snapshot() {
    return { notificationsQueued: this.queue.length, notificationsInFlight: this.active };
  }

  async close() {
    this.accepting = false;
    this.#wakeWorkers();
    await Promise.all(this.workers);
  }

  #wakeWorkers() {
    const waiters = this.waiters.splice(0);
    for (const wake of waiters) wake();
  }

  async #runWorker() {
    while (true) {
      const reservation = this.queue.shift();
      if (!reservation) {
        if (!this.accepting) return;
        await new Promise(resolve => this.waiters.push(resolve));
        continue;
      }
      this.active += 1;
      try {
        await this.sender.sendConfirmation(reservation);
        this.stats.increment('notificationsCompleted');
      } catch (error) {
        this.stats.increment('notificationsFailed');
        console.error(`Notification for ${reservation.id} failed:`, error);
      } finally {
        this.active -= 1;
      }
    }
  }
}
