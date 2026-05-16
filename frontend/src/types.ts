export interface User {
  id: number
  username: string
  email?: string
  role: string        // 'admin' | 'user'
  is_admin: boolean
}

export interface UserInfo {
  id: number
  username: string
  email: string | null
  role: string
  is_admin: boolean
  is_approved: boolean
  created_at: string
}

export interface CollectionStat {
  name: string
  id: string
  count: number
  metadata: Record<string, unknown> | null
  dimension: number | null
  distance: string | null
}

export interface MetricsResponse {
  total_vectors: number
  total_collections: number
  collections: CollectionStat[]
  ops_last_24h: Record<string, number>
  avg_query_latency_ms: number | null
  p95_query_latency_ms: number | null
}

export interface OperationPoint {
  hour: string
  upsert: number
  query: number
  delete: number
  add: number
}

export interface ApiKey {
  id: number
  name: string
  key_prefix: string
  role: string
  created_at: string
  last_used_at: string | null
  is_active: boolean
  full_key?: string
}

export interface CollectionItem {
  ids: string[]
  documents: (string | null)[]
  metadatas: (Record<string, unknown> | null)[]
  embeddings: number[][] | null
}
