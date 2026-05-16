import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import Layout from '../components/Layout'
import api from '../api/client'
import type { CollectionItem, MetricsResponse } from '../types'

export default function CollectionDetail() {
  const { name } = useParams<{ name: string }>()
  const [items, setItems] = useState<CollectionItem | null>(null)
  const [count, setCount] = useState<number>(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [queryText, setQueryText] = useState('')
  const [queryResults, setQueryResults] = useState<CollectionItem | null>(null)
  const [querying, setQuerying] = useState(false)
  const limit = 20

  const loadItems = async (off = 0) => {
    setLoading(true)
    try {
      const [itemsRes, metricsRes] = await Promise.all([
        api.get<CollectionItem>(`/web/collections/${name}/items?offset=${off}&limit=${limit}`),
        api.get<MetricsResponse>('/web/metrics'),
      ])
      setItems(itemsRes.data)
      const col = metricsRes.data.collections.find((c) => c.name === name)
      setCount(col?.count ?? 0)
    } catch {
      setError('Failed to load collection data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (name) loadItems(0)
  }, [name])

  const handleQuery = async () => {
    if (!queryText.trim()) return
    setQuerying(true)
    setQueryResults(null)
    try {
      const res = await api.post(`/web/collections/${name}/query`, {
        query_texts: [queryText],
        n_results: 10,
      })
      const data = res.data
      setQueryResults({
        ids: data.ids?.[0] ?? [],
        documents: data.documents?.[0] ?? [],
        metadatas: data.metadatas?.[0] ?? [],
        embeddings: null,
      })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg ?? 'Query failed.')
    } finally {
      setQuerying(false)
    }
  }

  const displayItems = queryResults ?? items

  return (
    <Layout>
      <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-2 text-sm text-zinc-500">
          <Link to="/collections" className="hover:text-zinc-300 transition-colors">Collections</Link>
          <span>/</span>
          <span className="text-zinc-100 font-medium">{name}</span>
        </div>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100">{name}</h1>
            <p className="mt-1 text-sm text-zinc-500">{count.toLocaleString()} vectors</p>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        <div className="bg-surface-2 border border-surface-3 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-zinc-300 mb-3">Query Collection</h2>
          <div className="flex gap-3">
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleQuery()}
              placeholder="Enter query text to find similar vectors…"
              className="flex-1 rounded-lg bg-surface-3 border border-surface-4 text-zinc-100 px-3 py-2.5 text-sm placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
            />
            <button
              onClick={handleQuery}
              disabled={querying || !queryText.trim()}
              className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
            >
              {querying ? 'Searching…' : 'Search'}
            </button>
            {queryResults && (
              <button
                onClick={() => setQueryResults(null)}
                className="border border-surface-4 text-zinc-400 hover:text-zinc-100 text-sm px-4 py-2.5 rounded-lg transition-colors"
              >
                Clear
              </button>
            )}
          </div>
          {queryResults && (
            <p className="mt-2 text-xs text-zinc-500">Showing top {queryResults.ids.length} results for "{queryText}"</p>
          )}
        </div>

        <div className="bg-surface-2 border border-surface-3 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-surface-3">
            <h2 className="text-sm font-semibold text-zinc-300">
              {queryResults ? 'Query Results' : 'Items'}
            </h2>
            {!queryResults && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-zinc-600">
                  {offset + 1}–{Math.min(offset + limit, count)} of {count}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => { const o = Math.max(0, offset - limit); setOffset(o); loadItems(o) }}
                    disabled={offset === 0}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-surface-3 disabled:opacity-40 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <button
                    onClick={() => { const o = offset + limit; setOffset(o); loadItems(o) }}
                    disabled={offset + limit >= count}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-surface-3 disabled:opacity-40 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>

          {loading ? (
            <div className="p-8 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-14 bg-surface-3 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : !displayItems || displayItems.ids.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-zinc-600">
                {queryResults ? 'No results found.' : 'No items in this collection yet.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-zinc-500 uppercase tracking-wider border-b border-surface-3">
                    <th className="px-6 py-3 text-left">ID</th>
                    <th className="px-6 py-3 text-left">Document</th>
                    <th className="px-6 py-3 text-left">Metadata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-3">
                  {displayItems.ids.map((id, i) => (
                    <tr key={id} className="hover:bg-surface-3/40 transition-colors">
                      <td className="px-6 py-3 font-mono text-xs text-zinc-400 max-w-[140px] truncate">
                        {id}
                      </td>
                      <td className="px-6 py-3 text-zinc-300 max-w-xs">
                        <p className="truncate text-xs">
                          {displayItems.documents[i] ?? <span className="text-zinc-600 italic">null</span>}
                        </p>
                      </td>
                      <td className="px-6 py-3 font-mono text-xs text-zinc-500 max-w-xs">
                        {displayItems.metadatas[i]
                          ? <span className="truncate block">{JSON.stringify(displayItems.metadatas[i])}</span>
                          : <span className="italic text-zinc-600">null</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}
