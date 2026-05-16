import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import CreateCollectionModal from '../components/CreateCollectionModal'
import api from '../api/client'
import { useAuth } from '../contexts/AuthContext'
import type { MetricsResponse, CollectionStat } from '../types'

function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K'
  return String(n)
}

export default function Collections() {
  const { user } = useAuth()
  const isAdmin = user?.is_admin ?? false
  const [collections, setCollections] = useState<CollectionStat[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const res = await api.get<MetricsResponse>('/web/metrics')
      setCollections(res.data.collections)
    } catch {
      setError('Failed to load collections.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleDelete = async (name: string) => {
    if (!confirm(`Delete collection "${name}"? This cannot be undone.`)) return
    setDeleting(name)
    try {
      await api.delete(`/web/collections/${name}`)
      await load()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg ?? 'Failed to delete collection.')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <Layout>
      <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100">Collections</h1>
            <p className="mt-1 text-sm text-zinc-500">Manage your vector indexes</p>
          </div>
          {isAdmin && (
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Collection
            </button>
          )}
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-surface-2 border border-surface-3 animate-pulse" />
            ))}
          </div>
        ) : collections.length === 0 ? (
          <div className="text-center py-16 bg-surface-2 border border-surface-3 rounded-xl">
            <div className="w-12 h-12 rounded-xl bg-surface-3 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <p className="text-zinc-400 font-medium">No collections yet</p>
            <p className="text-zinc-600 text-sm mt-1">Create your first vector collection to get started</p>
            {isAdmin && (
              <button
                onClick={() => setShowCreate(true)}
                className="mt-4 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                Create Collection
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {collections.map((col) => (
              <div key={col.id} className="bg-surface-2 border border-surface-3 rounded-xl p-5 hover:border-surface-4 transition-colors group">
                <div className="flex items-start justify-between mb-4">
                  <div className="min-w-0">
                    <Link
                      to={`/collections/${col.name}`}
                      className="font-semibold text-zinc-100 hover:text-brand-400 transition-colors truncate block"
                    >
                      {col.name}
                    </Link>
                    <p className="text-xs text-zinc-600 font-mono mt-0.5">{col.id.slice(0, 12)}…</p>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => handleDelete(col.name)}
                      disabled={deleting === col.name}
                      className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-all ml-2 flex-shrink-0"
                      title="Delete collection"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-surface-3 rounded-lg px-3 py-2">
                    <p className="text-xs text-zinc-500">Vectors</p>
                    <p className="text-lg font-bold text-zinc-100">{fmt(col.count)}</p>
                  </div>
                  <div className="bg-surface-3 rounded-lg px-3 py-2">
                    <p className="text-xs text-zinc-500">Metric</p>
                    <p className="text-sm font-semibold text-zinc-100 uppercase">{col.distance ?? 'l2'}</p>
                  </div>
                </div>

                {col.dimension && (
                  <p className="mt-3 text-xs text-zinc-600">Dimension: {col.dimension}</p>
                )}

                <Link
                  to={`/collections/${col.name}`}
                  className="mt-4 flex items-center justify-between text-xs text-brand-400 hover:text-brand-300 transition-colors"
                >
                  <span>Browse & query</span>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateCollectionModal onClose={() => setShowCreate(false)} onCreated={load} />
      )}
    </Layout>
  )
}
