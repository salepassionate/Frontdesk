// Turns database/API failures into messages that are safe to show users.
// Used on the server (Postgres error codes) and the client (thrown Errors).

export function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'code' in error) {
    if (error.code === '23P01') return 'This time was just booked. Refresh appointments and choose another time.';
    if (error.code === '23505') return 'That record already exists.';
    if (error.code === '42P01') return 'The database is not initialized. Start it with `docker compose up -d` (see docs/SETUP.md).';
    if (error.code === 'ECONNREFUSED') return 'The database is not running. Start it with `docker compose up -d`.';
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return 'Something went wrong. Please try again.';
}
