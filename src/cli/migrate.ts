import { SqliteMigrator } from '../utils/sqlite_migrator.ts'
import { join } from 'https://deno.land/std@0.224.0/path/mod.ts'

const DATA_DIR = './data'

async function migrate() {
  const migrator = new SqliteMigrator()
  console.log('Starting migration to SQLite...')

  // Clear mentions table to remove old comment mentions if we're re-running
  try {
    // @ts-ignore: private access for a quick fix
    migrator.db.execute('DELETE FROM mentions');
  } catch (err) {
    console.error('Failed to clear mentions:', err);
  }

  try {
    for await (const entry of Deno.readDir(DATA_DIR)) {
      if (entry.isFile && entry.name.endsWith('.json')) {
        console.log(`Migrating ${entry.name}...`)
        await migrator.migrateFile(join(DATA_DIR, entry.name))
      }
    }
    console.log('Migration complete.')
  } catch (err) {
    console.error('Migration failed:', err)
  } finally {
    migrator.close()
  }
}

if (import.meta.main) {
  migrate()
}
