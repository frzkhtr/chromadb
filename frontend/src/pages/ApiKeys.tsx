import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import Layout from '../components/Layout'
import CreateKeyModal from '../components/CreateKeyModal'
import api from '../api/client'
import type { ApiKey } from '../types'

export default function ApiKeys() {
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [newKey, setNewKey] = useState<ApiKey | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const res = await api.get<ApiKey[]>('/keys')
      setKeys(res.data)
    } catch {
      setError('Failed to load API keys.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleCreated = (key: ApiKey) => {
    setNewKey(key)
    load()
  }

  const handleRevoke = async (id: number) => {
    if (!confirm('Revoke this API key? Any apps using it will stop working.')) return
    try {
      await api.delete(`/keys/${id}`)
      await load()
    } catch {
      setError('Failed to revoke key.')
    }
  }

  const copyKey = async (key: string) => {
    await navigator.clipboard.writeText(key)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Layout>
      <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100">API Keys</h1>
            <p className="mt-1 text-sm text-zinc-500">Authenticate Python clients with your ChromaDB instance</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Key
          </button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        {newKey?.full_key && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.07 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <p className="text-sm font-semibold text-amber-400">Save this key — it won't be shown again</p>
            </div>
            <div className="flex items-center gap-3">
              <code className="flex-1 font-mono text-sm bg-surface-3 border border-surface-4 rounded-lg px-4 py-3 text-zinc-200 break-all">
                {newKey.full_key}
              </code>
              <button
                onClick={() => copyKey(newKey.full_key!)}
                className="flex-shrink-0 flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium px-4 py-3 rounded-lg transition-colors"
              >
                {copied ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                )}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <button onClick={() => setNewKey(null)} className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">
              Dismiss
            </button>
          </div>
        )}

        <div className="bg-surface-2 border border-surface-3 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-3">
            <h2 className="text-sm font-semibold text-zinc-300">Your API Keys</h2>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(2)].map((_, i) => (
                <div key={i} className="h-16 bg-surface-3 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : keys.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-zinc-600">No API keys yet. Create one to connect Python clients.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-zinc-500 uppercase tracking-wider border-b border-surface-3">
                  <th className="px-6 py-3 text-left">Name</th>
                  <th className="px-6 py-3 text-left">Key</th>
                  <th className="px-6 py-3 text-left hidden md:table-cell">Created</th>
                  <th className="px-6 py-3 text-left hidden md:table-cell">Last used</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-3">
                {keys.map((key) => (
                  <tr key={key.id} className="hover:bg-surface-3/40 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-zinc-200">{key.name}</div>
                      <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${key.role === 'admin' ? 'bg-brand-500/20 text-brand-400' : 'bg-surface-3 text-zinc-500'}`}>
                        {key.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-zinc-400">
                      {key.key_prefix}••••••••••••
                    </td>
                    <td className="px-6 py-4 text-zinc-500 hidden md:table-cell text-xs">
                      {format(new Date(key.created_at), 'MMM d, yyyy')}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 hidden md:table-cell text-xs">
                      {key.last_used_at
                        ? format(new Date(key.last_used_at), 'MMM d, yyyy HH:mm')
                        : <span className="italic text-zinc-600">Never</span>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleRevoke(key.id)}
                        className="text-xs text-red-400 hover:text-red-300 transition-colors"
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showCreate && (
        <CreateKeyModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      )}
    </Layout>
  )
}
