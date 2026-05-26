import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Filter, Trash2, AlertTriangle } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { ClientStatusBadge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { useData } from '../../contexts/DataContext'
import { useAuth } from '../../contexts/AuthContext'
import { formatCurrency, formatDate } from '../../utils/formatters'
import { STRATEGY_LABELS } from '../../types'
import type { Client, ClientStatus } from '../../types'
import ClientFormModal from './ClientFormModal'

export default function Clients() {
  const { clients, closings, deleteClient, users } = useData()
  const { isAdminMaster } = useAuth()
  const navigate = useNavigate()

  // Capital Atual de cada cliente = closingCurrentCapital do último fechamento concluído
  const lastClosingCapitalMap = useMemo(() => {
    const map: Record<string, number> = {}
    const valid = closings.filter(fc => fc.status === 'completed' && !fc.isDeleted)
    const sorted = [...valid].sort((a, b) =>
      (b.closingDate ?? b.referenceMonth).localeCompare(a.closingDate ?? a.referenceMonth)
    )
    sorted.forEach(fc => {
      if (map[fc.clientId] === undefined && fc.closingCurrentCapital != null) {
        map[fc.clientId] = fc.closingCurrentCapital
      }
    })
    return map
  }, [closings])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<ClientStatus | 'all'>('all')
  const [showForm, setShowForm] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<Client | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const filtered = clients.filter(c => {
    const matchSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase()) ||
      c.cpfCnpj?.includes(search)
    const matchStatus = statusFilter === 'all' || c.status === statusFilter
    return matchSearch && matchStatus
  })

  async function handleDelete(client: Client) {
    try {
      setDeleteError(null)
      setDeleteLoading(true)
      await deleteClient(client.id)
      setDeleteConfirm(null)
    } catch (err) {
      setDeleteError((err as Error).message || 'Erro ao inativar cliente.')
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Clientes</h1>
          <p className="text-sm text-gray-500">{clients.length} clientes cadastrados</p>
        </div>
        {isAdminMaster && (
          <Button icon={<Plus size={16} />} onClick={() => setShowForm(true)}>
            Novo Cliente
          </Button>
        )}
      </div>

      {/* Filtros */}
      <Card padding="sm" className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por nome, e-mail ou CPF/CNPJ..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-400"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={15} className="text-gray-400 flex-shrink-0" />
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as ClientStatus | 'all')}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-navy-400"
          >
            <option value="all">Todos os status</option>
            <option value="active">Ativo</option>
            <option value="pending">Pendente</option>
            <option value="inactive">Inativo</option>
          </select>
        </div>
      </Card>

      {/* Tabela de clientes */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Cliente</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Capital Atual</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden lg:table-cell">Estratégia</th>
                <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden sm:table-cell">Entrada</th>
                <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(client => (
                <tr
                  key={client.id}
                  className="hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/admin/clients/${client.id}`)}
                >
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-gray-900">{client.name}</p>
                    <p className="text-xs text-gray-400">{client.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-right hidden md:table-cell">
                    <p className="font-semibold text-gray-900">{formatCurrency(lastClosingCapitalMap[client.id] ?? 0)}</p>
                    <p className="text-xs text-gray-400">
                      Inicial: {formatCurrency(client.initialInvestment)}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 hidden lg:table-cell">
                    <p className="text-gray-700 max-w-[200px] truncate text-xs">
                      {STRATEGY_LABELS[client.strategy]}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-center hidden sm:table-cell">
                    <span className="text-gray-500 text-xs">{formatDate(client.entryDate)}</span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <ClientStatusBadge status={client.status} />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3 justify-end">
                      <button
                        className="text-xs text-navy-700 hover:text-navy-900 font-medium"
                        onClick={e => { e.stopPropagation(); navigate(`/admin/clients/${client.id}`) }}
                      >
                        Detalhes →
                      </button>
                      {isAdminMaster && (
                        <button
                          onClick={e => { e.stopPropagation(); setDeleteConfirm(client); setDeleteError(null) }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Inativar cliente"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-gray-400">
                    Nenhum cliente encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {showForm && <ClientFormModal onClose={() => setShowForm(false)} />}

      {deleteConfirm && (
        <Modal
          open
          onClose={() => { setDeleteConfirm(null); setDeleteError(null) }}
          title="Inativar cliente"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteConfirm(null); setDeleteError(null) }}>Cancelar</Button>
              <Button variant="danger" loading={deleteLoading} onClick={() => handleDelete(deleteConfirm)}>
                Confirmar Inativação
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">Nome:</span>
                <span className="font-medium text-gray-800">{deleteConfirm.name}</span>
              </div>
              {deleteConfirm.email && (
                <div className="flex justify-between">
                  <span className="text-gray-500">E-mail:</span>
                  <span className="font-medium text-gray-700">{deleteConfirm.email}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Capital atual:</span>
                <span className="font-semibold text-gray-800">{formatCurrency(deleteConfirm.currentCapital)}</span>
              </div>
              {deleteConfirm.userId && users.find(u => u.id === deleteConfirm.userId) && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Usuário vinculado:</span>
                  <span className="font-medium text-amber-700">
                    {users.find(u => u.id === deleteConfirm.userId)?.name}
                  </span>
                </div>
              )}
            </div>

            {deleteConfirm.userId && users.find(u => u.id === deleteConfirm.userId) && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                <p>O usuário <strong>{users.find(u => u.id === deleteConfirm.userId)?.name}</strong> também será inativado e não poderá mais acessar o sistema.</p>
              </div>
            )}

            <p className="text-sm text-gray-600">
              O cliente será <strong>inativado</strong>. O histórico financeiro é preservado.
            </p>

            {deleteError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{deleteError}</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
