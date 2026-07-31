import path from 'node:path'
import { askGemini } from './gemini.js'
import { extractText } from './extractText.js'
import type { TreeNodeRow, DocumentRow, AskResult } from '../types/domain.js'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads')

function outlineText(nodes: TreeNodeRow[]): string {
  return nodes
    .map((n) => `- [${n.node_id}] ${n.title} (p.${n.start_index}-${n.end_index}): ${n.summary}`)
    .join('\n')
}

// Step 1: reasoning over the tree (no full-text yet) — mirrors PageIndex's agentic tree search.
async function selectRelevantNodes(nodes: TreeNodeRow[], question: string): Promise<TreeNodeRow[]> {
  const prompt = `You are navigating a document's table-of-contents tree to answer a question.
Given the outline below, pick the node_id(s) most likely to contain the answer.

Return ONLY a JSON array of node_id strings, e.g. ["0002", "0003"]. Pick as few as needed, never more than 3.

OUTLINE:
${outlineText(nodes)}

QUESTION: ${question}`

  const raw = await askGemini(prompt)
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/)
  const ids: string[] = JSON.parse((fenced ? fenced[1] : raw).trim())
  return nodes.filter((n) => ids.includes(n.node_id))
}

// Step 2: answer grounded in only the selected sections' actual page text.
async function answerFromSections(selectedNodes: TreeNodeRow[], pages: string[], question: string): Promise<string> {
  const context = selectedNodes
    .map((n) => {
      const start = Math.max(1, n.start_index || 1)
      const end = Math.min(pages.length, n.end_index || start)
      const text = pages.slice(start - 1, end).join('\n')
      return `SECTION "${n.title}" (p.${start}-${end}, node ${n.node_id}):\n${text}`
    })
    .join('\n\n')

  const prompt = `Answer the question using ONLY the sections below. If the answer isn't in them, say so.
Be concise. Do not invent page numbers or section names beyond what's given.

${context}

QUESTION: ${question}`

  return askGemini(prompt)
}

// FR-5: Ask a question against a document — reasoning-based retrieval, cited to real sections.
export async function askDocument(document: DocumentRow, nodes: TreeNodeRow[], question: string): Promise<AskResult> {
  const selected = await selectRelevantNodes(nodes, question)
  if (!selected.length) {
    return { answer: "I couldn't find a relevant section to answer this from.", citations: [] }
  }

  const { pages } = await extractText(path.join(UPLOAD_DIR, document.filename))
  const answer = await answerFromSections(selected, pages, question)

  return {
    answer,
    citations: selected.map((n) => ({
      node_id: n.node_id,
      title: n.title,
      start_index: n.start_index,
      end_index: n.end_index,
    })),
  }
}
