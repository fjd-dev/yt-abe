import { DB } from 'https://deno.land/x/sqlite@v3.9.1/mod.ts'

const SQLITE_PATH = './data/community_analysis.db'

function runAnalysis() {
  const db = new DB(SQLITE_PATH)
  
  console.log('--- Top 10 Most Mentioned Handles ---')
  const results = db.query(`
    SELECT mentioned_handle, COUNT(*) as count 
    FROM mentions 
    GROUP BY mentioned_handle 
    ORDER BY count DESC 
    LIMIT 10
  `)

  for (const [handle, count] of results) {
    console.log(`@${handle}: ${count} mention(s)`)
  }

  console.log('\n--- Post Count by Channel ---')
  const channels = db.query(`
    SELECT title, (SELECT COUNT(*) FROM posts WHERE channel_id = channels.id) as post_count
    FROM channels
  `)
  for (const [title, count] of channels) {
    console.log(`${title}: ${count} post(s)`)
  }

  db.close()
}

if (import.meta.main) {
  runAnalysis()
}
