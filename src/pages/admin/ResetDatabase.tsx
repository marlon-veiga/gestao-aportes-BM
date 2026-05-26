import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Trash2, ShieldOff } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { useAuth } from '../../contexts/AuthContext'
import { resetDatabase } from '../../services/deleteService'

const CONFIRM_PHRASE = 'RESETAR BANCO'

export default function ResetDatabase() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState<1 | 2>(1)
  const [confirmText, setConfirmText] = useState('')
  const [isResetting, setIsResetting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function handleReset() {
    if (confirmText !== CONFIRM_PHRASE) {
      setError('Texto de confirmação incorreto.')
      return
    }
    try {
      setIsResetting(true)
      setError(null)
      await resetDatabase({
        id: user!.id,
        name: user!.name,
        email: user!.email,
      })
      setDone(true)
      // Aguarda 3s e faz logout
      setTimeout(async () => {
        await logout()
      }, 3000)
    } catch (err) {
      setError('Erro ao resetar: ' + (err as Error).message)
      setIsResetting(false)
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
          <ShieldOff size={28} className="text-emerald-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">Banco Resetado com Sucesso</h2>
        <p className="text-gray-500 text-sm">Você será desconectado em instantes...</p>
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Aviso principal */}
      <Card padding="lg" className="border-2 border-red-200 bg-red-50">
        <div className="flex items-start gap-3">
          <AlertTriangle size={22} className="text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="font-bold text-red-700 text-base">Zona de Perigo — Ação Irreversível</h2>
            <p className="text-sm text-red-600 mt-1">
              Esta ação apaga <strong>permanentemente</strong> todos os dados operacionais do sistema.
            </p>
          </div>
        </div>
      </Card>

      {/* O que será apagado */}
      <Card padding="lg">
        <h3 className="text-sm font-semibold text-gray-800 mb-3">O que será apagado:</h3>
        <ul className="text-sm text-gray-700 space-y-1.5 list-disc list-inside">
          <li>Todos os <strong>clientes</strong> cadastrados</li>
          <li>Todos os <strong>fechamentos mensais</strong></li>
          <li>Todos os <strong>usuários</strong> (exceto sua conta)</li>
          <li>Todos os <strong>documentos</strong> e <strong>aceites</strong></li>
          <li>Todo o <strong>histórico de auditoria</strong></li>
        </ul>

        <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          <strong>Preservado:</strong> Sua conta de Admin Master. Um log permanente de reset será gravado em <code>system_logs</code>.
        </div>

        {/* Passo 1: confirmação inicial */}
        {step === 1 && (
          <div className="mt-5 flex gap-3">
            <Button variant="outline" onClick={() => navigate('/admin/dashboard')} className="flex-1">
              Voltar
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={14} />}
              onClick={() => setStep(2)}
              className="flex-1"
            >
              Entendo os Riscos — Continuar
            </Button>
          </div>
        )}

        {/* Passo 2: digitação da frase */}
        {step === 2 && (
          <div className="mt-5 space-y-4">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
              Para confirmar, digite exatamente:{' '}
              <code className="font-mono font-bold bg-amber-100 px-1 py-0.5 rounded">{CONFIRM_PHRASE}</code>
            </div>

            <input
              type="text"
              value={confirmText}
              onChange={e => { setConfirmText(e.target.value); setError(null) }}
              placeholder={CONFIRM_PHRASE}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-400"
              autoComplete="off"
              spellCheck={false}
            />

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
            )}

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => { setStep(1); setConfirmText(''); setError(null) }}
                className="flex-1"
                disabled={isResetting}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                loading={isResetting}
                disabled={confirmText !== CONFIRM_PHRASE}
                onClick={handleReset}
                className="flex-1"
              >
                Resetar Banco de Dados
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
