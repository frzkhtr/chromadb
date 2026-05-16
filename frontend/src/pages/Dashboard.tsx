import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { format, parseISO } from 'date-fns'
import Layout from '../components/Layout'
import MetricCard from '../components/MetricCard'
import api from '../api/client'
import type { MetricsResponse, OperationPoint } from '../types'

function fmt(n: number | null | undefined) {
  if (n == null) return '—'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K'
  return String(n)
}

function fmtMs(ms: number | null | undefined) {
  if (ms == null) return '—'
  return ms.toFixed(1) + ' ms'
}

export default function Dashboard() {
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null)
  const [history, setHistory] = useState<OperationPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const [metricsRes, histRes] = await Promise.all([
          api.get<MetricsResponse>('/web/metrics'),
          api.get<OperationPoint[]>('/web/ops-history?hours=24'),
        ])
        setMetrics(metricsRes.data)
        setHistory(histRes.data)
      } catch {
        setError('Failed to load metrics.')
      } finally {
        setLoading(false)
      }
    }
    load()
    const interval = setInterval(load, 30_000)
    return () => clearInterval(interval)
  }, [])

  const totalOps = metrics
    ? Object.values(metrics.ops_last_24h).reduce((a, b) => a + b, 0)
    : 0

  const chartData = history.map((p) => ({
    ...p,
    hour: format(parseISO(p.hour), 'HH:mm'),
  }))

  return (
    <Layout>
      <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-500">Real-time overview of your ChromaDB instance</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        {loading && !metrics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-surface-2 border border-surface-3 animate-pulse" />
            ))}
          </div>
        )}

        {metrics && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Total Vectors"
                value={fmt(metrics.total_vectors)}
                sub="across all collections"
                accent
                icon={<VectorIcon />}
              />
              <MetricCard
                label="Collections"
                value={metrics.total_collections}
                sub="active indexes"
                icon={<LayersIcon />}
              />
              <MetricCard
                label="Ops (24h)"
                value={fmt(totalOps)}
                sub={`${fmt(metrics.ops_last_24h.query ?? 0)} queries`}
                icon={<ActivityIcon />}
              />
              <MetricCard
                label="Avg Query Latency"
                value={fmtMs(metrics.avg_query_latency_ms)}
                sub={`p95: ${fmtMs(metrics.p95_query_latency_ms)}`}
                icon={<TimerIcon />}
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {['upsert', 'query', 'delete', 'add'].map((op) => (
                <div key={op} className="bg-surface-2 border border-surface-3 rounded-xl p-4">
                  <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">{op}</p>
                  <p className="text-xl font-bold text-zinc-100">{fmt(metrics.ops_last_24h[op] ?? 0)}</p>
                  <p className="text-xs text-zinc-600 mt-0.5">last 24h</p>
                </div>
              ))}
            </div>

            <div className="bg-surface-2 border border-surface-3 rounded-xl p-6">
              <h2 className="text-sm font-semibold text-zinc-300 mb-4">Operations (last 24h)</h2>
              {chartData.length === 0 ? (
                <p className="text-sm text-zinc-600 text-center py-8">No operations recorded yet</p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorQuery" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorUpsert" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="hour" tick={{ fill: '#71717a', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ background: '#27272a', border: '1px solid #3f3f46', borderRadius: 8 }}
                      labelStyle={{ color: '#d4d4d8' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#71717a' }} />
                    <Area type="monotone" dataKey="query" stroke="#6366f1" fill="url(#colorQuery)" strokeWidth={2} />
                    <Area type="monotone" dataKey="upsert" stroke="#22d3ee" fill="url(#colorUpsert)" strokeWidth={2} />
                    <Area type="monotone" dataKey="add" stroke="#34d399" fill="none" strokeWidth={2} />
                    <Area type="monotone" dataKey="delete" stroke="#f87171" fill="none" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="bg-surface-2 border border-surface-3 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-surface-3">
                <h2 className="text-sm font-semibold text-zinc-300">Collections</h2>
                <Link to="/collections" className="text-xs text-brand-400 hover:text-brand-300 transition-colors">
                  View all →
                </Link>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-zinc-500 uppercase tracking-wider">
                    <th className="px-6 py-3 text-left">Name</th>
                    <th className="px-6 py-3 text-right">Vectors</th>
                    <th className="px-6 py-3 text-left hidden md:table-cell">Metric</th>
                    <th className="px-6 py-3 text-right hidden md:table-cell">Dimension</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-3">
                  {metrics.collections.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-zinc-600">
                        No collections yet.{' '}
                        <Link to="/collections" className="text-brand-400 hover:underline">Create one</Link>
                      </td>
                    </tr>
                  ) : (
                    metrics.collections.map((col) => (
                      <tr key={col.id} className="hover:bg-surface-3/40 transition-colors">
                        <td className="px-6 py-4">
                          <Link to={`/collections/${col.name}`} className="font-medium text-zinc-100 hover:text-brand-400 transition-colors">
                            {col.name}
                          </Link>
                          <p className="text-xs text-zinc-600 font-mono mt-0.5">{col.id.slice(0, 8)}…</p>
                        </td>
                        <td className="px-6 py-4 text-right font-mono text-zinc-300">{fmt(col.count)}</td>
                        <td className="px-6 py-4 hidden md:table-cell">
                          <span className="text-xs bg-surface-3 text-zinc-400 px-2 py-0.5 rounded-full">
                            {col.distance ?? 'l2'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right text-zinc-500 hidden md:table-cell">
                          {col.dimension ?? '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Layout>
  )
}

function VectorIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
    </svg>
  )
}
function LayersIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  )
}
function ActivityIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  )
}
function TimerIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}
