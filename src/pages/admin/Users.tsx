import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { UserPlus, Pencil, Trash2, ShieldCheck, Eye, User, Lock, AlertTriangle } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { Badge } from '../../components/common/Badge'
import { useData } from '../../contexts/DataContext'
import { useAuth } from '../../contexts/AuthContext'
import { adminCreateUser } from '../../services/userService'
import type { UserRecord, UserRole } from '../../types'

const ROLE_OPTIONS = [
  { value: 'admin_master', label: 'Admin Master (acesso total)' },
  { value: 'admin_view', label: 'Admin Consulta (somente leitura)' },
  { value: 'client', label: 'Cliente (apenas área do cliente)' },
  { value: 'socio_view', label: 'Sócio Consulta (cliente + admin consulta)' },
]

function roleBadge(role: UserRole) {
  if (role === 'admin_master') return <Badge variant="gold" size="sm"><ShieldCheck size={11} className="mr-1" />Admin Master</Badge>
  if (role === 'admin_view') return <Badge variant="info" size="sm"><Eye size={11} className="mr-1" />Admin Consulta</Badge>
  if (role === 'socio_view') return <Badge variant="warning" size="sm"><Eye size={11} className="mr-1" />Sócio Consulta</Badge>
  return <Badge variant="neutral" size="sm"><User size={11} className="mr-1" />Cliente</Badge>
}

type UserFormValues = Omit<UserRecord, 'id'> & { confirmPassword?: string }

interface UserFormModalProps {
  onClose: () => void
  editTarget: UserRecord | null
  clients: import('../../types').Client[]
  addUser: (u: Omit<UserRecord, 'id'>) => Promise<UserRecord>
  updateUser: (id: string, data: Partial<UserRecord>) => Promise<void>
  currentUserId: string
  currentUserName: string
  currentUserId2: string
}

function UserFormModal({ onClose, editTarget, clients, addUser, updateUser, currentUserId, currentUserName }: UserFormModalProps) {
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<UserFormValues>({
    defaultValues: editTarget
      ? { ...editTarget, confirmPassword: '' }
      : {
          name: '',
          email: '',
          role: 'client',
          active: true,
          password: '',
          confirmPassword: '',
          avatar: undefined,
          clientId: undefined,
        },
  })

  const watchedRole = watch('role')
  const watchedPassword = watch('password')

  async function onSubmit(data: UserFormValues) {
    setFormError(null)
    const { confirmPassword: _cp, password, ...rest } = data
    try {
      if (editTarget) {
        await updateUser(editTarget.id, rest)
        onClose()
      } else {
        if (!password) { setFormError('Senha obrigatória.'); return }
        // Cria no Firebase Auth + Firestore via app secundária
        const result = await adminCreateUser(
          data.email,
          password,
          { name: data.name, email: data.email, role: data.role, active: data.active ?? true, clientId: data.clientId, avatar: data.avatar },
          currentUserId,
          currentUserName
        )
        if (result.error) { setFormError(result.error); return }
        onClose()
      }
    } catch (err) {
      console.error('[UserFormModal] onSubmit error:', err)
      setFormError('Erro ao salvar os dados. Verifique sua conexão e tente novamente.')
    }
  }

  const clientOptions = [
    { value: '', label: 'Nenhum (somente admin)' },
    ...clients.map(c => ({ value: c.id, label: c.name })),
  ]

  return (
    <Modal
      open
      onClose={onClose}
      title={editTarget ? `Editar usuário — ${editTarget.name}` : 'Novo Usuário'}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button loading={isSubmitting} onClick={handleSubmit(onSubmit)}>Salvar</Button>
        </>
      }
    >
      <form className="space-y-4" noValidate>
        {formError && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{formError}</p>
        )}
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Nome completo"
            required
            error={errors.name?.message}
            {...register('name', { required: 'Nome obrigatório' })}
          />
          <Input
            label="E-mail"
            type="email"
            required
            error={errors.email?.message}
            {...register('email', { required: 'E-mail obrigatório' })}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Perfil de acesso"
            options={ROLE_OPTIONS}
            {...register('role')}
          />
          <div className="flex items-center gap-3 pt-6">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="w-4 h-4 rounded accent-navy-700"
                {...register('active')}
              />
              <span className="text-sm text-gray-700">Conta ativa</span>
            </label>
          </div>
        </div>

        {/* clientId aparece para cliente e socio_view */}
        {(watchedRole === 'client' || watchedRole === 'socio_view') && (
          <Select
            label="Vincular ao cliente"
            options={clientOptions}
            {...register('clientId')}
          />
        )}

        {/* Senha */}
        <div className="border-t border-gray-100 pt-4">
          <p className="text-xs font-semibold text-gray-500 uppercase mb-3 flex items-center gap-1.5">
            <Lock size={12} /> Senha
            {editTarget && <span className="font-normal normal-case text-gray-400">(deixe em branco para manter a atual)</span>}
          </p>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label={editTarget ? 'Nova senha' : 'Senha'}
              type="password"
              autoComplete="new-password"
              error={errors.password?.message}
              {...register('password', {
                required: editTarget ? false : 'Senha obrigatória',
                minLength: { value: 4, message: 'Mínimo 4 caracteres' },
              })}
            />
            <Input
              label="Confirmar senha"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword', {
                validate: v => {
                  if (!watchedPassword && !v) return true
                  return v === watchedPassword || 'Senhas não conferem'
                },
              })}
            />
          </div>
        </div>
      </form>
    </Modal>
  )
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function UsersPage() {
  const { users, addUser, updateUser, deleteUser, clients } = useData()
  const { user: currentUser, isAdminMaster } = useAuth()
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<UserRecord | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<UserRecord | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [filterRole, setFilterRole] = useState<UserRole | 'all'>('all')

  const filtered = users.filter(u =>
    filterRole === 'all' || u.role === filterRole
  )

  const roleOptions = [
    { value: 'all', label: 'Todos os perfis' },
    ...ROLE_OPTIONS,
  ]

  function openEdit(u: UserRecord) {
    setEditTarget(u)
    setShowForm(true)
  }

  async function handleDelete(u: UserRecord) {
    if (u.id === currentUser?.id) return
    try {
      setDeleteError(null)
      await deleteUser(u.id)
      setDeleteConfirm(null)
    } catch (err) {
      setDeleteError((err as Error).message || 'Erro ao inativar usuário.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Gestão de Usuários</h1>
          <p className="text-sm text-gray-500">{users.length} usuários cadastrados</p>
        </div>
        {isAdminMaster && (
          <Button icon={<UserPlus size={16} />} onClick={() => { setEditTarget(null); setShowForm(true) }}>
            Novo Usuário
          </Button>
        )}
      </div>

      {/* Aviso leitura-apenas */}
      {!isAdminMaster && (
        <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-lg px-4 py-2.5 text-sm text-blue-700">
          <Eye size={15} className="flex-shrink-0" />
          Modo visualização — você não pode criar, editar ou excluir usuários.
        </div>
      )}

      {/* Filtros */}
      <Card padding="sm">
        <Select
          options={roleOptions}
          value={filterRole}
          onChange={e => setFilterRole(e.target.value as UserRole | 'all')}
          className="sm:w-64"
        />
      </Card>

      {/* Tabela */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {['Usuário', 'E-mail', 'Perfil', 'Cliente vinculado', 'Status', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(u => {
                const linkedClient = u.clientId ? clients.find(c => c.id === u.clientId) : null
                const isMe = u.id === currentUser?.id
                return (
                  <tr key={u.id} className={`hover:bg-gray-50 ${isMe ? 'bg-gold-50/40' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-navy-100 text-navy-700 flex items-center justify-center text-sm font-bold flex-shrink-0">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-800">{u.name}</p>
                          {isMe && <span className="text-[10px] text-gold-600 font-semibold">Você</span>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{u.email}</td>
                    <td className="px-4 py-3">{roleBadge(u.role)}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {linkedClient ? linkedClient.name : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        u.active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                      }`}>
                        {u.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        {isAdminMaster && (
                          <button
                            onClick={() => openEdit(u)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-navy-700 hover:bg-navy-50 transition-colors"
                            title="Editar"
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                        {isAdminMaster && !isMe && (
                          <button
                            onClick={() => setDeleteConfirm(u)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            title="Excluir"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">
                    Nenhum usuário encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Formulário — apenas admin_master */}
      {showForm && isAdminMaster && (
        <UserFormModal
          onClose={() => { setShowForm(false); setEditTarget(null) }}
          editTarget={editTarget}
          clients={clients}
          addUser={addUser}
          updateUser={updateUser}
          currentUserId={currentUser!.id}
          currentUserName={currentUser!.name}
          currentUserId2={currentUser!.id}
        />
      )}

      {/* Confirmação de inativação */}
      {deleteConfirm && (
        <Modal
          open
          onClose={() => { setDeleteConfirm(null); setDeleteError(null) }}
          title="Inativar usuário"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteConfirm(null); setDeleteError(null) }}>Cancelar</Button>
              <Button variant="danger" onClick={() => handleDelete(deleteConfirm)}>Confirmar Inativação</Button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">Nome:</span>
                <span className="font-medium text-gray-800">{deleteConfirm.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">E-mail:</span>
                <span className="font-medium text-gray-700">{deleteConfirm.email}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Perfil:</span>
                <span>{roleBadge(deleteConfirm.role)}</span>
              </div>
              {deleteConfirm.clientId && clients.find(c => c.id === deleteConfirm.clientId) && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Cliente vinculado:</span>
                  <span className="font-medium text-amber-700">
                    {clients.find(c => c.id === deleteConfirm.clientId)?.name}
                  </span>
                </div>
              )}
            </div>

            {deleteConfirm.clientId && clients.find(c => c.id === deleteConfirm.clientId) && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                <p>O cliente <strong>{clients.find(c => c.id === deleteConfirm.clientId)?.name}</strong> também será inativado. O histórico financeiro é preservado.</p>
              </div>
            )}

            <p className="text-sm text-gray-600">
              O usuário será <strong>inativado</strong> e não poderá mais acessar o sistema.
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
