/** @typedef {{ room: string, type: string }} Room */
/** @typedef {{ findAvailable(stay: {checkIn: string, checkOut: string}): Promise<Room[]>, exists(room: string): Promise<boolean> }} RoomCatalog */
export const ROOM_TYPES = Object.freeze(['standard', 'deluxe']);
