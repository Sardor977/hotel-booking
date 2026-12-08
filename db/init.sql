CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SEQUENCE IF NOT EXISTS reservation_id_seq START WITH 101;

CREATE TABLE IF NOT EXISTS rooms (
    room_number text PRIMARY KEY,
    room_type text NOT NULL CHECK (room_type IN ('standard', 'deluxe'))
);

CREATE TABLE IF NOT EXISTS reservations (
    id text PRIMARY KEY,
    guest_name text NOT NULL,
    guest_email text NOT NULL,
    room text NOT NULL REFERENCES rooms(room_number),
    check_in date NOT NULL,
    check_out date NOT NULL,
    status text NOT NULL CHECK (status IN ('Confirmed', 'Cancelled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (check_out > check_in)
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reservations_no_overlapping_confirmed') THEN
    ALTER TABLE reservations ADD CONSTRAINT reservations_no_overlapping_confirmed
      EXCLUDE USING gist (
        room WITH =,
        daterange(check_in, check_out, '[)') WITH &&
      ) WHERE (status = 'Confirmed');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS idempotency_keys (
    key text PRIMARY KEY,
    request_hash text NOT NULL,
    reservation_id text REFERENCES reservations(id),
    response_status integer NOT NULL DEFAULT 201,
    response_body jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE idempotency_keys ADD COLUMN IF NOT EXISTS response_status integer NOT NULL DEFAULT 201;
ALTER TABLE idempotency_keys ADD COLUMN IF NOT EXISTS response_body jsonb;

INSERT INTO rooms (room_number, room_type) VALUES ('R7', 'standard'), ('R8', 'deluxe')
ON CONFLICT (room_number) DO NOTHING;
