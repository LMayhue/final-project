import pg from "pg";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env and fill in your database credentials."
  );
}

// Return DATE columns (like orders.pickup_date) as plain "YYYY-MM-DD" strings.
// By default pg turns them into JavaScript Dates at local midnight, and those
// become UTC timestamps in JSON, which can show up as the previous day.
// 1082 is PostgreSQL's type id for DATE.
pg.types.setTypeParser(1082, (value) => value);

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export default pool;
