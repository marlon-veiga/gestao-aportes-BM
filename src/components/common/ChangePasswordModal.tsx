import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Modal } from './Modal'
import { Button } from './Button'
import { Input } from './Input'
import { changePassword } from '../../services/authService'
import { addAuditLog } from '../../services/auditService'
import { useAuth } from '../../contexts/AuthContext'

interface Props {
  open: boolean
  onClose: () => void
}

type FormValues = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export function ChangePasswordModal({ open, onClose }: Props) {
  const { user } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } })

  const newPassword = watch('newPassword')

  async function onSubmit(data: FormValues) {
    setServerError(null)
    const result = await changePassword(data.currentPassword, data.newPassword)
    if (result.error) {
      setServerError(result.error)
      return
    }
    // Audit log (fire-and-forget)
    if (user) {
      addAuditLog({
        userId: user.id,
        userName: user.name,
        action: 'update',
        entityType: 'user',
        entityId: user.id,
        description: 'Senha alterada pelo próprio usuário',
      }).catch(console.error)
    }
    setSuccess(true)
  }

  function handleClose() {
    reset()
    setServerError(null)
    setSuccess(false)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Alterar Senha"
      size="sm"
      footer={
        success ? (
          <Button onClick={handleClose}>Fechar</Button>
        ) : (
          <>
            <Button variant="outline" onClick={handleClose}>Cancelar</Button>
            <Button loading={isSubmitting} onClick={handleSubmit(onSubmit)}>
              Salvar Nova Senha
            </Button>
          </>
        )
      }
    >
      {success ? (
        <div className="py-4 text-center">
          <p className="text-green-600 font-semibold text-sm">Senha alterada com sucesso!</p>
        </div>
      ) : (
        <form className="space-y-4" noValidate>
          {serverError && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {serverError}
            </p>
          )}
          <Input
            label="Senha atual"
            type="password"
            autoComplete="current-password"
            required
            error={errors.currentPassword?.message}
            {...register('currentPassword', { required: 'Informe a senha atual' })}
          />
          <Input
            label="Nova senha"
            type="password"
            autoComplete="new-password"
            required
            error={errors.newPassword?.message}
            {...register('newPassword', {
              required: 'Informe a nova senha',
              minLength: { value: 6, message: 'Mínimo 6 caracteres' },
            })}
          />
          <Input
            label="Confirmar nova senha"
            type="password"
            autoComplete="new-password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword', {
              required: 'Confirme a nova senha',
              validate: v => v === newPassword || 'As senhas não conferem',
            })}
          />
        </form>
      )}
    </Modal>
  )
}
