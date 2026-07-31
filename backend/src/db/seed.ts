import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { pool } from './pool.js'

// Seeds one internal team account for local dev/testing (FR-6).
async function seed() {
  const email = process.argv[2] || 'team@doc-index.local'
  const password = process.argv[3] || 'change-me-please'

  const hash = await bcrypt.hash(password, 10)
  await pool.query(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [email, hash]
  )
  console.log(`seeded user: ${email}`)
  await pool.end()
}

seed().catch((err) => {
  console.error('seed failed', err)
  process.exit(1)
})
