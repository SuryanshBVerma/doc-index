import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const pdfParse = require('pdf-parse')

export interface ExtractedText {
  pages: string[]
  fullText: string
}

// Extracts plain text from a supported document. PDFs are parsed page-by-page so
// tree nodes can cite real page ranges (PRD FR-2/FR-5 traceability requirement).
export async function extractText(filePath: string): Promise<ExtractedText> {
  const ext = path.extname(filePath).toLowerCase()
  const buffer = await fs.readFile(filePath)

  if (ext === '.pdf') {
    const pages: string[] = []
    await pdfParse(buffer, {
      pagerender: async (pageData: any) => {
        const content = await pageData.getTextContent()
        const text = content.items.map((i: any) => i.str).join(' ')
        pages.push(text)
        return text
      },
    })
    return { pages, fullText: pages.join('\n\n') }
  }

  const text = buffer.toString('utf-8')
  return { pages: [text], fullText: text }
}
