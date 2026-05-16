import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import Layout from '../components/Layout'
import api from '../api/client'
import type { UserInfo } from '../types'

export default function AdminUsers() {
  const [users, setUsers] = useState<UserInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const res = await api.get<UserInfo[]>('/web/admin/users')
      setUsers(res.data)
    } catch {
      setError('Failed to load users.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const approve = async (id: number) => {
    try {
      await api.post(`/web/admin/users/${id}/approve`)
      await load()
    } catch {
      setError('Failed to approve user.')
    }
  }

  const reject = async (id: number, username: string) => {
    if (!confirm(`Reject and delete account request from "${username}"?`)) return
    try {
      await api.post(`/web/admin/users/${id}/reject`)
      await load()
    } catch {
      setError('Failed to reject user.')
    }
  }

  const setRole = async (id: number, role: string) => {
    try {
      await api.put(`/web/admin/users/${id}/role`, { role })
      await load()
    } catch {
      setError('Failed to update role.')
    }
  }

  const deleteUser = async (id: number, username: string) => {
    if (!confirm(`Delete user "${username}"? This cannot be undone.`)) return
    try {
      await api.delete(`/web/admin/users/${id}`)
      await load()
    } catch {
      setError('Failed to delete user.')
    }
  }

  const pending = users.filter((u) => !u.is_approved)
  const active = users.filter((u) => u.is_approved)

  return (
    <Layout>
      <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">User Management</h1>
          <p className="mt-1 text-sm text-zinc-500">Approve signups and manage user roles</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        {/* Pending approvals */}
        <div className="bg-surface-2 border border-surface-3 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-3 flex items-center gap-3">
            <h2 className="text-sm font-semibold text-zinc-300">Pending Approval</h2>
            {pending.length > 0 && (
              <span className="text-xs font-medium bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">
                {pending.length}
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(2)].map((_, i) => <div key={i} className="h-14 bg-surface-3 rounded-lg animate-pulse" />)}
            </div>
          ) : pending.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-600">No pending requests</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-zinc-500 uppercase tracking-wider border-b border-surface-3">
                  <th className="px-6 py-3 text-left">Username</th>
                  <th className="px-6 py-3 text-left">Email</th>
                  <th className="px-6 py-3 text-left hidden md:table-cell">Requested</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-3">
                {pending.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-3/40 transition-colors">
                    <td className="px-6 py-4 font-medium text-zinc-200">{u.username}</td>
                    <td className="px-6 py-4 text-zinc-400 text-xs">{u.email ?? '—'}</td>
                    <td className="px-6 py-4 text-zinc-500 text-xs hidden md:table-cell">
                      {format(new Date(u.created_at), 'MMM d, yyyy')}
                    </td>
                    <td className="px-6 py-4 text-right flex items-center justify-end gap-3">
                      <button
                        onClick={() => approve(u.id)}
                        className="text-xs font-medium text-green-400 hover:text-green-300 transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => reject(u.id, u.username)}
                        className="text-xs text-red-400 hover:text-red-300 transition-colors"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Active users */}
        <div className="bg-surface-2 border border-surface-3 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-3">
            <h2 className="text-sm font-semibold text-zinc-300">Active Users</h2>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(3)].map((_, i) => <div key={i} className="h-14 bg-surface-3 rounded-lg animate-pulse" />)}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-zinc-500 uppercase tracking-wider border-b border-surface-3">
                  <th className="px-6 py-3 text-left">Username</th>
                  <th className="px-6 py-3 text-left">Email</th>
                  <th className="px-6 py-3 text-left">Role</th>
                  <th className="px-6 py-3 text-left hidden md:table-cell">Joined</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-3">
                {active.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-3/40 transition-colors">
                    <td className="px-6 py-4 font-medium text-zinc-200">{u.username}</td>
                    <td className="px-6 py-4 text-zinc-400 text-xs">{u.email ?? '—'}</td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        u.role === 'admin'
                          ? 'bg-brand-500/20 text-brand-400'
                          : 'bg-surface-3 text-zinc-400'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-zinc-500 text-xs hidden md:table-cell">
                      {format(new Date(u.created_at), 'MMM d, yyyy')}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <select
                          value={u.role}
                          onChange={(e) => setRole(u.id, e.target.value)}
                          className="text-xs bg-surface-3 border border-surface-4 text-zinc-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-brand-500"
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                        <button
                          onClick={() => deleteUser(u.id, u.username)}
                          className="text-xs text-red-400 hover:text-red-300 transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Layout>
  )
}
