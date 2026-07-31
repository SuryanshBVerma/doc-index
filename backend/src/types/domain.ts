export interface TreeNodeRow {
  node_id: string
  parent_node_id: string | null
  title: string
  start_index: number | null
  end_index: number | null
  summary: string
}

export interface DocumentRow {
  id: number
  filename: string
  status: string
}

export interface Citation {
  node_id: string
  title: string
  start_index: number | null
  end_index: number | null
}

export interface GlobalCitation extends Citation {
  document_id: number
  document_title: string
}

export interface AskResult {
  answer: string
  citations: Citation[]
}

export interface GlobalAskResult {
  answer: string
  citations: GlobalCitation[]
}
