/** @typedef {{ sendConfirmation(reservation: object): Promise<{accepted: boolean}> }} NotificationSender */
export function confirmationFor(reservation) {
  return { reservationId: reservation.id, guestEmail: reservation.guestEmail };
}
