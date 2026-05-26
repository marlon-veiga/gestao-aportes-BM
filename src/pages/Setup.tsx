// ─── Página de Setup — primeiro acesso ao sistema ────────────────────────────
// Exibida automaticamente quando não há admin_master cadastrado no Firestore.
import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shield, AlertTriangle, CheckCircle } from 'lucide-react'
import { createAuthUser } from '../services/authService'
import { createUserProfile, hasAdminMaster } from '../services/userService'

type Step = 'check' | 'form' | 'done'

export default function Setup() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('check')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [form, setForm] = useState({
    name:            '',
    email:           '',
    password:        '',
    confirmPassword: '',
  })

  // Verifica se já existe admin — se sim, redireciona para login
  useEffect(() => {
    hasAdminMaster().then(exists => {
      if (exists) {
        navigate('/login', { replace: true })
      } else {
        setStep('form')
      }
    })
  }, [navigate])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!form.name.trim())  return setError('Informe o nome.')
    if (!form.email.trim()) return setError('Informe o e-mail.')
    if (form.password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.')
    if (form.password !== form.confirmPassword) return setError('As senhas não coincidem.')

    setIsSubmitting(true)
    try {
      const authResult = await createAuthUser(form.email.trim(), form.password)
      if (authResult.error || !authResult.uid) { setError(authResult.error ?? 'UID não retornado.'); return }

      await createUserProfile(authResult.uid, {
        name:   form.name.trim(),
        email:  form.email.trim(),
        role:   'admin_master',
        active: true,
        createdBy:     authResult.uid,
        createdByName: form.name.trim(),
      })

      setStep('done')
    } catch {
      setError('Erro inesperado ao criar conta. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (step === 'check') {
    return (
      <div className="min-h-screen bg-navy-900 flex items-center justify-center">
        <div className="text-white text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gold-400 mx-auto mb-4" />
          <p>Verificando configuração do sistema...</p>
        </div>
      </div>
    )
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-navy-900 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <CheckCircle size={56} className="text-emerald-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-navy-900 mb-2">Conta criada com sucesso!</h1>
          <p className="text-gray-600 mb-6">
            O administrador master foi criado. Faça login para começar.
          </p>
          <button
            onClick={() => navigate('/login', { replace: true })}
            className="w-full bg-navy-800 text-white rounded-lg py-3 font-semibold hover:bg-navy-700 transition-colors"
          >
            Ir para o Login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-navy-900 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-6">
          <Shield size={48} className="text-gold-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-navy-900">Configuração Inicial</h1>
          <p className="text-sm text-gray-500 mt-1">
            Crie a conta do administrador master para começar a usar o sistema.
          </p>
        </div>

        {/* Aviso */}
        <div className="flex gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-5 text-sm text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <p>Esta página só está disponível uma vez. Após criar a conta, ela não será acessível novamente.</p>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nome completo</label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-navy-500 focus:border-transparent"
              placeholder="Seu nome"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">E-mail</label>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-navy-500 focus:border-transparent"
              placeholder="admin@exemplo.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Senha (mín. 8 caracteres)</label>
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              required
              minLength={8}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-navy-500 focus:border-transparent"
              placeholder="••••••••"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar senha</label>
            <input
              name="confirmPassword"
              type="password"
              value={form.confirmPassword}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-navy-500 focus:border-transparent"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-navy-800 text-white rounded-lg py-3 font-semibold hover:bg-navy-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Criando conta...' : 'Criar conta de administrador'}
          </button>
        </form>
      </div>
    </div>
  )
}
