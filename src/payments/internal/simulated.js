export class SimulatedPaymentService {
  async authorize(_reservation) {
    // The teaching baseline has no payment. This adapter exists only as a context placeholder.
    return { status: 'NotRequired' };
  }
}
