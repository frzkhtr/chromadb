interface MetricCardProps {
  label: string
  value: string | number
  sub?: string
  accent?: boolean
  icon?: React.ReactNode
}

export default function MetricCard({ label, value, sub, accent, icon }: MetricCardProps) {
  return (
    <div className={`rounded-xl border p-5 ${accent ? 'border-brand-600/40 bg-brand-600/10' : 'border-surface-3 bg-surface-2'}`}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">{label}</p>
        {icon && <span className="text-zinc-500">{icon}</span>}
      </div>
      <p className={`text-3xl font-bold ${accent ? 'text-brand-300' : 'text-zinc-100'}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-zinc-500">{sub}</p>}
    </div>
  )
}
