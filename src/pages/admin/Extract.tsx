import { useState } from 'react'
import { Search, ScrollText, Download } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { useData } from '../../contexts/DataContext'
import { useAuth } from '../../contexts/AuthContext'
import { exportAuditPDF, exportAuditXLSX } from '../../services/exportService'
import type { AuditAction } from '../../types'

const ACTION_LABELS: Record<string, string> = {
  create:  'Criação',
  update:  'Atualização',
  delete:  'Exclusão',
  complete: 'Conclusão',
  rectify: 'Retificação',
  login:   'Login',
  logout:  'Logout',
  export:  'Exportação',
  upload:  'Upload',
}

export default function Extract() {
  const { auditLogs, clients } = useData()
  const { isAdminMaster } = useAuth()
  const [search, setSearch] = useState('')
  const [filterAction, setFilterAction] = useState<string>('all')
  const [filterClient, setFilterClient] = useState<string>('all')

  const filtered = auditLogs.filter(e => {
    const matchSearch =
      e.description.toLowerCase().includes(search.toLowerCase()) ||
      e.userName.toLowerCase().includes(search.toLowerCase()) ||
      (e.entityName ?? '').toLowerCase().includes(search.toLowerCase())
    const matchAction = filterAction === 'all' || e.action === filterAction
    const matchClient = filterClient === 'all' || e.entityId === filterClient
    return matchSearch && matchAction && matchClient
  })

  const actionOptions = [
    { value: 'all', label: 'Todas as ações' },
    ...Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label })),
  ]

  const clientOptions = [
    { value: 'all', label: 'Todos os clientes' },
    ...clients.map(c => ({ value: c.id, label: c.name })),
  ]

  function formatDateTime(iso: string) {
    if (!iso) return '—'
    const d = new Date(iso)
    return {
      date: d.toLocaleDateString('pt-BR'),
      time: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Extrato Operacional</h1>
          <p className="text-sm text-gray-500">{auditLogs.length} registros de auditoria</p>
        </div>
        {isAdminMaster && auditLogs.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" icon={<Download size={14} />} onClick={() => exportAuditXLSX(filtered)}>
              Excel
            </Button>
            <Button variant="outline" size="sm" icon={<Download size={14} />} onClick={() => exportAuditPDF(filtered)}>
              PDF
            </Button>
          </div>
        )}
      </div>

      {/* Filtros */}
      <Card padding="sm" className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por descrição, usuário ou entidade..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-400"
          />
        </div>
        <select
          value={filterAction}
          onChange={e => setFilterAction(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-navy-400 sm:w-52"
        >
          {actionOptions.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select
          value={filterClient}
          onChange={e => setFilterClient(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-navy-400 sm:w-48"
        >
          {clientOptions.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </Card>

      {/* Tabela */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {['Data / Hora', 'Responsável', 'Ação', 'Entidade', 'Descrição'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(entry => {
                const dt = formatDateTime(entry.createdAt)
                return (
                  <tr key={entry.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600 text-xs">
                      {typeof dt === 'object' ? (
                        <>
                          <p className="font-medium">{dt.date}</p>
                          <p className="text-gray-400">{dt.time}</p>
                        </>
                      ) : dt}
                    </td>
                    <td className="px-4 py-3 text-gray-700 text-xs">
                      <p className="font-medium">{entry.userName}</p>
                      {entry.userEmail && <p className="text-gray-400">{entry.userEmail}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-navy-50 text-navy-700">
                        {ACTION_LABELS[entry.action] ?? entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {entry.entityName ?? entry.entityType ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700 max-w-xs truncate">
                      {entry.description}
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-gray-400">
                    <ScrollText size={32} className="mx-auto mb-2 opacity-30" />
                    Nenhum registro encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
