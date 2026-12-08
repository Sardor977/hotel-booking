export class EmailNotificationSender {
  constructor({ delaySeconds = 0 } = {}) { this.delayMs = Math.max(0, delaySeconds) * 1000; }

  async sendConfirmation(reservation) {
    if (this.delayMs > 0) await new Promise(resolve => setTimeout(resolve, this.delayMs));
    // Local teaching adapter: replace this with a real email provider integration later.
    console.log(`Confirmation email simulated for ${reservation.id} (${reservation.guestEmail}).`);
  }
}
