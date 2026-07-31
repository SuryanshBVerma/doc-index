import path from 'node:path'
import { askGemini } from './gemini.js'
import { extractText } from './extractText.js'
import type { GlobalAskResult, GlobalCitation } from '../types/domain.js'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads')

interface SearchableNode {
  document_id: number
  document_title: string
  filename: string
  node_id: string
  title: string
  start_index: number | null
  end_index: number | null
  summary: string
}

function outlineText(nodes: SearchableNode[]): string {
  return nodes
    .map(
      (n) =>
        `- [doc:${n.document_id}/node:${n.node_id}] "${n.document_title}" \u203a ${n.title} (p.${n.start_index}-${n.end_index}): ${n.summary}`
    )
    .join('\n')
}

// Step 1: reason over every document's outline at once to find the best-matching section(s), regardless of which document they live in.
async function selectRelevantNodes(nodes: SearchableNode[], question: string): Promise<SearchableNode[]> {
  const prompt = `You are searching across a library of documents to answer a question. Each line below is one
section from one document, tagged with its document id and node id.

Return ONLY a JSON array of strings in the form "doc:<document_id>/node:<node_id>", e.g. ["doc:3/node:0002"].
Pick as few as needed, never more than 4, across as many documents as are actually relevant.

LIBRARY OUTLINE:
${outlineText(nodes)}

QUESTION: ${question}`

  const raw = await askGemini(prompt)
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/)
  const keys: string[] = JSON.parse((fenced ? fenced[1] : raw).trim())
  const keySet = new Set(keys)
  return nodes.filter((n) => keySet.has(`doc:${n.document_id}/node:${n.node_id}`))
}

// Step 2: answer grounded only in the selected sections' real page text, across whichever documents they came from.
async function answerFromSections(selected: SearchableNode[], question: string): Promise<string> {
  const textByFile = new Map<string, string[]>()
  const sections: string[] = []

  for (const n of selected) {
    if (!textByFile.has(n.filename)) {
      const { pages } = await extractText(path.join(UPLOAD_DIR, n.filename))
      textByFile.set(n.filename, pages)
    }
    const pages = textByFile.get(n.filename)!
    const start = Math.max(1, n.start_index || 1)
    const end = Math.min(pages.length, n.end_index || start)
    const text = pages.slice(start - 1, end).join('\n')
    sections.push(`SECTION from "${n.document_title}" \u2014 "${n.title}" (p.${start}-${end}):\n${text}`)
  }

  const prompt = `Answer the question using ONLY the sections below, which may come from different documents.
Name which document each part of your answer comes from. If the answer isn't in them, say so.
Be concise. Do not invent page numbers, section names, or document names beyond what's given.

${sections.join('\n\n')}

QUESTION: ${question}`

  return askGemini(prompt)
}

// Cross-document reasoning retrieval — the "global search" over the whole library.
export async function searchLibrary(nodes: SearchableNode[], question: string): Promise<GlobalAskResult> {
  const selected = await selectRelevantNodes(nodes, question)
  if (!selected.length) {
    return { answer: "I couldn't find a relevant section in any document to answer this from.", citations: [] }
  }

  const answer = await answerFromSections(selected, question)

  const citations: GlobalCitation[] = selected.map((n) => ({
    document_id: n.document_id,
    document_title: n.document_title,
    node_id: n.node_id,
    title: n.title,
    start_index: n.start_index,
    end_index: n.end_index,
  }))

  return { answer, citations }
}

export type { SearchableNode }
