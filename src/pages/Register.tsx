import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Eye, EyeOff, TrendingUp, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

interface RegisterFormValues {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export default function Register() {
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>()

  const password = watch('password')

  async function onSubmit(data: RegisterFormValues) {
    const result = await registerUser({
      name:     data.name.trim(),
      email:    data.email.toLowerCase().trim(),
      password: data.password,
    })

    if (!result.success) {
      setError('email', { message: result.error ?? 'Erro ao criar conta.' })
      return
    }

    setSuccess(true)
    // Usuário já está autenticado após o cadastro → redireciona para o dashboard
    setTimeout(() => navigate('/client/dashboard'), 2000)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 flex items-center justify-center p-4">
      {/* Decoração de fundo */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gold-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-navy-500/20 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-navy-700 to-navy-800 px-8 py-8 text-center">
            <div className="w-16 h-16 bg-gold-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
              <TrendingUp size={32} className="text-white" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">Gestão de Aportes</h1>
          </div>

          {/* Formulário */}
          <div className="px-8 py-8">
            {success ? (
              <div className="text-center py-6">
                <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 size={28} className="text-green-600" />
                </div>
                <h2 className="text-lg font-semibold text-gray-800 mb-2">Cadastro realizado!</h2>
                <p className="text-sm text-gray-500">
                  Sua conta foi criada com status <strong>pendente</strong>. Redirecionando…
                </p>
              </div>
            ) : (
              <>
                <h2 className="text-lg font-semibold text-gray-800 mb-1">Criar conta</h2>
                <p className="text-sm text-gray-500 mb-6">
                  Preencha seus dados para solicitar acesso
                </p>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>

                  {/* Nome */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Nome completo <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="Seu nome"
                      {...register('name', {
                        required: 'Informe seu nome',
                        minLength: { value: 3, message: 'Mínimo de 3 caracteres' },
                      })}
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent transition-colors"
                    />
                    {errors.name && (
                      <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>
                    )}
                  </div>

                  {/* E-mail */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      E-mail <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="seu@email.com"
                      {...register('email', {
                        required: 'Informe seu e-mail',
                        pattern: { value: /^\S+@\S+\.\S+$/, message: 'E-mail inválido' },
                      })}
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent transition-colors"
                    />
                    {errors.email && (
                      <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>
                    )}
                  </div>

                  {/* Senha */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Senha <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Mínimo 6 caracteres"
                        {...register('password', {
                          required: 'Informe uma senha',
                          minLength: { value: 6, message: 'Mínimo de 6 caracteres' },
                        })}
                        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm pr-10 focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(p => !p)}
                        tabIndex={-1}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs text-red-500 mt-1">{errors.password.message}</p>
                    )}
                  </div>

                  {/* Confirmar Senha */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Confirmar senha <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Repita a senha"
                        {...register('confirmPassword', {
                          required: 'Confirme sua senha',
                          validate: v => v === password || 'As senhas não coincidem',
                        })}
                        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm pr-10 focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm(p => !p)}
                        tabIndex={-1}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-xs text-red-500 mt-1">{errors.confirmPassword.message}</p>
                    )}
                  </div>

                  {/* Aviso de status pendente */}
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-700">
                    Após o cadastro, sua conta ficará com status <strong>pendente</strong> até
                    ser ativada por um administrador.
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-navy-700 hover:bg-navy-800 disabled:opacity-60 text-white font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 mt-2"
                  >
                    {isSubmitting ? (
                      <>
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                        </svg>
                        Cadastrando…
                      </>
                    ) : (
                      'Criar conta'
                    )}
                  </button>
                </form>

                <p className="text-center text-sm text-gray-500 mt-6">
                  Já tem conta?{' '}
                  <Link to="/login" className="text-navy-700 font-semibold hover:underline">
                    Entrar
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-navy-300 mt-4 opacity-70">
          Gestão de Aportes © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  )
}
