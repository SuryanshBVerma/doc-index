export interface Document {
  id: number
  title: string
  status: 'queued' | 'processing' | 'ready' | 'failed'
  created_at: string
}

export interface TreeNode {
  node_id: string
  parent_node_id: string | null
  title: string
  start_index: number | null
  end_index: number | null
  summary: string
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

export interface AskResponse {
  answer: string
  citations: Citation[]
}

export interface GlobalSearchResponse {
  answer: string
  citations: GlobalCitation[]
}
