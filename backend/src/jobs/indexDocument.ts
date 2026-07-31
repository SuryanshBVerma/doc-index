import path from 'node:path'
import { pool } from '../db/pool.js'
import { extractText } from '../services/extractText.js'
import { buildTreeIndex } from '../services/treeIndex.js'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads')

// FR-2: Generate Tree Index. Runs after upload; updates the document's status
// through queued -> processing -> ready|failed so the UI can poll/reflect progress.
export async function indexDocument(documentId: number, filename: string): Promise<void> {
  await pool.query('UPDATE documents SET status = $1 WHERE id = $2', ['processing', documentId])

  try {
    const { pages } = await extractText(path.join(UPLOAD_DIR, filename))
    const nodes = await buildTreeIndex(pages)

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      for (const node of nodes) {
        await client.query(
          `INSERT INTO tree_nodes (document_id, node_id, parent_node_id, title, start_index, end_index, summary)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [documentId, node.node_id, node.parent_node_id, node.title, node.start_index, node.end_index, node.summary]
        )
      }
      await client.query('UPDATE documents SET status = $1 WHERE id = $2', ['ready', documentId])
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  } catch (err) {
    console.error(`tree indexing failed for document ${documentId}:`, err)
    await pool.query('UPDATE documents SET status = $1 WHERE id = $2', ['failed', documentId])
  }
}
