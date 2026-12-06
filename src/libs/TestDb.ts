import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '@/models/Schema';

/**
 * Creates an in-memory Postgres with the app's migrations, for unit tests that read and write the database. Tests
 * swap it in for `./DB` with `vi.mock`.
 * @returns The database.
 */
export const createTestDb = async () => {
  const db = drizzle({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: 'migrations' });

  return db;
};
