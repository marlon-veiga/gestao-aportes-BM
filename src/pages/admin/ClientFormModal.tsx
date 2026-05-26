import { useForm, Controller } from 'react-hook-form'
import { useState } from 'react'
import { Modal } from '../../components/common/Modal'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { CurrencyInput } from '../../components/common/CurrencyInput'
import { PercentInput } from '../../components/common/PercentInput'
import { useData } from '../../contexts/DataContext'
import { useAuth } from '../../contexts/AuthContext'
import { adminCreateUser } from '../../services/userService'
import { STRATEGY_LABELS } from '../../types'
import type { Client, Strategy, ClientStatus } from '../../types'

type FormValues = Omit<Client, 'id' | 'createdAt' | 'updatedAt' | 'customStrategyConfig'> & {
  withdrawalPercent?: number
  reinvestmentPercent?: number
  fullReinvestmentMonths?: number
  createUserAccess?: boolean
  accessPassword?: string
  accessConfirmPassword?: string
}

interface Props {
  onClose: () => void
  client?: Client
}

const strategyOptions = Object.entries(STRATEGY_LABELS).map(([value, label]) => ({
  value,
  label,
}))

const statusOptions: { value: string; label: string }[] = [
  { value: 'active', label: 'Ativo' },
  { value: 'pending', label: 'Pendente' },
  { value: 'inactive', label: 'Inativo' },
]

export default function ClientFormModal({ onClose, client }: Props) {
  const { addClient, updateClient, addEntry } = useData()
  const { user } = useAuth()
  const isEditing = !!client
  const [userError, setUserError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: client
      ? {
          ...client,
          monthlyFeeType: client.monthlyFeeType ?? (client.monthlyFeeFixed ? 'fixed' : 'percent') as 'fixed' | 'percent',
          monthlyFeeCalculationBase: client.monthlyFeeCalculationBase ?? 'monthly_return' as 'capital' | 'monthly_return' | 'withdrawal',
          withdrawalPercent: client.customStrategyConfig?.withdrawalPercent,
          reinvestmentPercent: client.customStrategyConfig?.reinvestmentPercent,
          fullReinvestmentMonths: client.customStrategyConfig?.fullReinvestmentMonths,
        }
      : {
          status: 'active',
          strategy: '40_60',
          grossReturnPercent: 4.5,
          platformFeePercent: 10,
          monthlyFeePercent: 0,
          monthlyFeeFixed: 0,
          monthlyFeeType: 'fixed' as const,
          monthlyFeeCalculationBase: 'monthly_return' as const,
          capitalDevolutionReinvested: false,
          currentCapital: 0,
          createUserAccess: false,
          accessPassword: '',
          accessConfirmPassword: '',
        },
  })

  const strategy = watch('strategy') as Strategy
  const watchCreateUser = watch('createUserAccess')
  const watchPassword  = watch('accessPassword')
  const watchFeeType = watch('monthlyFeeType') as 'fixed' | 'percent'

  async function onSubmit(data: FormValues) {
    setUserError(null)
    const customConfig =
      data.strategy === 'custom'
        ? {
            withdrawalPercent: Number(data.withdrawalPercent ?? 40),
            reinvestmentPercent: Number(data.reinvestmentPercent ?? 60),
            fullReinvestmentMonths: data.fullReinvestmentMonths
              ? Number(data.fullReinvestmentMonths)
              : undefined,
          }
        : undefined

    const payload = {
      name: data.name,
      cpfCnpj: data.cpfCnpj,
      phone: data.phone,
      email: data.email,
      entryDate: data.entryDate,
      initialInvestment: Number(data.initialInvestment),
      currentCapital: Number(data.currentCapital) || Number(data.initialInvestment),
      strategy: data.strategy as Strategy,
      grossReturnPercent: Number(data.grossReturnPercent),
      platformFeePercent: Number(data.platformFeePercent),
      monthlyFeePercent: Number(data.monthlyFeePercent),
      monthlyFeeFixed: data.monthlyFeeFixed ? Number(data.monthlyFeeFixed) : undefined,
      monthlyFeeType: (data.monthlyFeeType ?? 'fixed') as 'fixed' | 'percent',
      monthlyFeeCalculationBase: (data.monthlyFeeCalculationBase ?? 'monthly_return') as 'capital' | 'monthly_return' | 'withdrawal',
      capitalDevolutionReinvested: Boolean(data.capitalDevolutionReinvested),
      customStrategyConfig: customConfig,
      status: data.status as ClientStatus,
      notes: data.notes,
    }

    try {
      if (isEditing) {
        await updateClient(client!.id, payload)
        await addEntry(user!.id, user!.name, 'client_updated', `Dados do cliente ${data.name} atualizados`, { clientId: client!.id, clientName: data.name })
      } else {
        const newClient = await addClient(payload)
        await addEntry(user!.id, user!.name, 'client_registration', `Novo cliente cadastrado: ${data.name}`, { clientId: newClient.id, clientName: data.name, amount: payload.initialInvestment })

        // Cria conta de acesso vinculada ao cliente e faz o vínculo bidirecional
        if (data.createUserAccess && data.accessPassword) {
          if (!data.email) { setUserError('Informe o e-mail do cliente para criar o acesso.'); return }
          const result = await adminCreateUser(
            data.email,
            data.accessPassword,
            { name: data.name, email: data.email, role: 'client', active: true, clientId: newClient.id },
            user!.id,
            user!.name
          )
          if (result.error) { setUserError(`Erro ao criar acesso: ${result.error}`); return }
          // Salva o userId no documento do cliente (vínculo bidirecional)
          if (result.uid) {
            await updateClient(newClient.id, { userId: result.uid })
          }
        }
      }
      onClose()
    } catch (err) {
      console.error('[ClientFormModal] onSubmit error:', err)
      setUserError('Erro ao salvar os dados. Verifique sua conexão e tente novamente.')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isEditing ? 'Editar Cliente' : 'Novo Cliente'}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button loading={isSubmitting} onClick={handleSubmit(onSubmit)}>
            {isEditing ? 'Salvar Alterações' : 'Cadastrar Cliente'}
          </Button>
        </>
      }
    >
      <form className="space-y-5" noValidate>
        {/* Erro geral — visível sempre, inclusive ao editar */}
        {userError && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{userError}</p>
        )}
        {/* Dados pessoais */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Dados Pessoais</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Nome Completo" required placeholder="Ex.: João da Silva"
              hint="Nome completo do cliente conforme documento"
              {...register('name', { required: 'Nome obrigatório' })}
              error={errors.name?.message}
            />
            <Input label="E-mail" type="email" placeholder="email@exemplo.com"
              hint="Usado para envio de relatórios e acesso ao portal do cliente"
              {...register('email')} />
            <Input label="CPF / CNPJ" placeholder="000.000.000-00"
              hint="Documento de identificação para fins de compliance"
              {...register('cpfCnpj')} />
            <Input label="Telefone" placeholder="(11) 99999-9999"
              hint="Contato principal para comunicados e suporte"
              {...register('phone')} />
          </div>
        </div>

        {/* Aporte */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Aporte</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Data de Entrada" type="date" required
              hint="Data em que o cliente realizou o aporte inicial"
              {...register('entryDate', { required: 'Data obrigatória' })}
              error={errors.entryDate?.message}
            />
            <Controller
              control={control}
              name="initialInvestment"
              rules={{ required: 'Valor obrigatório', validate: v => (v != null && v > 0) || 'Informe o valor investido' }}
              render={({ field, fieldState }) => (
                <CurrencyInput
                  label="Valor Inicial (R$)"
                  required
                  hint="Valor aportado no momento da entrada do cliente"
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="currentCapital"
              render={({ field }) => (
                <CurrencyInput
                  label="Capital Atual (R$)"
                  hint="Capital em carteira hoje (atualizado a cada fechamento mensal)"
                  placeholder="= valor inicial se novo"
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          </div>
        </div>

        {/* Taxas e estratégia */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Taxas e Estratégia</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Controller
              control={control}
              name="grossReturnPercent"
              rules={{ required: true, min: 0 }}
              render={({ field }) => (
                <PercentInput
                  label="Retorno Mensal (%)"
                  required
                  hint="% de retorno mensal cadastrado para este cliente"
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <Controller
              control={control}
              name="platformFeePercent"
              render={({ field }) => (
                <PercentInput
                  label="Taxa saque plataforma (%)"
                  hint="% cobrado pela plataforma sobre o valor sacado pelo cliente"
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <Select
              label="Tipo de Fee Mensal"
              options={[
                { value: 'fixed', label: 'Fee Fixo (R$)' },
                { value: 'percent', label: 'Fee Percentual (%)' },
              ]}
              hint="Fee Fixo: cobra valor em R$ todo mês. Fee Percentual: cobra % sobre a base escolhida"
              {...register('monthlyFeeType')}
            />
          </div>

          {watchFeeType === 'fixed' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3">
              <Controller
                control={control}
                name="monthlyFeeFixed"
                render={({ field }) => (
                  <CurrencyInput
                    label="Fee Mensal em R$"
                    hint="Valor fixo cobrado mensalmente como fee de gestão"
                    placeholder="R$ 0,00"
                    value={field.value as number | undefined}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </div>
          )}

          {watchFeeType === 'percent' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3">
              <Controller
                control={control}
                name="monthlyFeePercent"
                render={({ field }) => (
                  <PercentInput
                    label="Fee Mensal em %"
                    hint="Percentual cobrado mensalmente sobre a base de cálculo selecionada"
                    value={field.value as number}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <Select
                label="Base de cálculo do Fee"
                options={[
                  { value: 'capital', label: 'Sob o capital aportado' },
                  { value: 'monthly_return', label: 'Sob o rendimento mensal' },
                  { value: 'withdrawal', label: 'Sob o saque realizado' },
                ]}
                hint="Define sobre qual valor o percentual de fee será aplicado"
                {...register('monthlyFeeCalculationBase')}
              />
            </div>
          )}
        </div>

        {/* Estratégia */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Estratégia de Distribuição</p>
          <Select
            label="Estratégia"
            options={strategyOptions}
            hint="Define como o rendimento mensal é distribuído entre saque e reinvestimento"
            {...register('strategy')}
          />

          {strategy === 'custom' && (
            <div className="grid grid-cols-3 gap-4 mt-3">
              <Input label="% Saque" type="number" step={1} min={0} max={100}
                placeholder="40"
                hint="Percentual do rendimento que o cliente retira mensalmente"
                {...register('withdrawalPercent', { min: 0, max: 100 })}
              />
              <Input label="% Reinvestimento" type="number" step={1} min={0} max={100}
                placeholder="60"
                hint="Percentual do rendimento que volta ao capital para crescimento"
                {...register('reinvestmentPercent', { min: 0, max: 100 })}
              />
              <Input label="Meses Reinvest. Total" type="number" step={1} min={0}
                placeholder="6 (opcional)"
                hint="Nº de meses iniciais em que 100% vai para reinvestimento antes de aplicar o % de saque"
                {...register('fullReinvestmentMonths', { min: 0 })}
              />
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <input type="checkbox" id="capitalDev" {...register('capitalDevolutionReinvested')}
              className="rounded border-gray-300 text-navy-700 focus:ring-navy-400"
            />
            <label htmlFor="capitalDev" className="text-sm text-gray-600">
              Devolução de capital (5%) entra no reinvestimento
              <span className="block text-xs text-gray-400 mt-0.5">Quando marcado, a parcela de devolução de capital de 5% ao mês é somada ao reinvestimento em vez de ser devolvida ao cliente</span>
            </label>
          </div>
        </div>

        {/* Status e observações */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select label="Status" options={statusOptions}
            hint="Ativo = operando normalmente | Pendente = aguardando documentação | Inativo = encerrado"
            {...register('status')} />
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Observações</label>
            <textarea
              rows={2}
              placeholder="Observações internas sobre o cliente..."
              {...register('notes')}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-400 resize-y"
            />
            <p className="text-xs text-gray-400 mt-1">Anotações internas visíveis apenas para administradores</p>
          </div>
        </div>

        {/* Acesso ao sistema — somente no cadastro novo */}
        {!isEditing && (
          <div className="border-t border-gray-100 pt-4">
            <label className="flex items-center gap-2 cursor-pointer select-none mb-3">
              <input
                type="checkbox"
                className="w-4 h-4 rounded accent-navy-700"
                {...register('createUserAccess')}
              />
              <span className="text-sm font-semibold text-gray-700">Criar login de acesso ao sistema para este cliente</span>
            </label>

            {watchCreateUser && (
              <div className="space-y-3 pl-6">
                <p className="text-xs text-gray-500">O login será criado com o e-mail informado acima. Defina a senha inicial:</p>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Senha inicial"
                    type="password"
                    autoComplete="new-password"
                    required
                    error={errors.accessPassword?.message}
                    {...register('accessPassword', {
                      validate: v => !watchCreateUser || (!!v && v.length >= 6) || 'Mínimo 6 caracteres',
                    })}
                  />
                  <Input
                    label="Confirmar senha"
                    type="password"
                    autoComplete="new-password"
                    error={errors.accessConfirmPassword?.message}
                    {...register('accessConfirmPassword', {
                      validate: v => !watchCreateUser || v === watchPassword || 'Senhas não conferem',
                    })}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  )
}
