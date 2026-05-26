import { format, addMonths, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type {
  Client,
  MonthlyProjectionRow,
  ProjectionResult,
  Strategy,
  CustomStrategyConfig,
  ScenarioResult,
  SimulatorInput,
  FifoPackage,
  FifoStrategyConfig,
  FifoSimulatorInput,
  FifoSimulationResult,
  FifoMonthRow,
} from '../types'

// ─── Cálculo de um único mês ──────────────────────────────────────────────────
interface MonthCalcInput {
  capitalBase: number
  grossReturnPercent: number
  platformFeePercent: number
  monthlyFeePercent: number
  monthlyFeeFixed?: number
  performanceFeePercent?: number  // legado — ignorado nos novos cálculos
  strategy: Strategy
  customConfig?: CustomStrategyConfig
  monthIndex: number
  totalMonths?: number
  startDate: string
}

interface MonthCalcOutput {
  grossReturn: number
  platformFee: number
  netProfit: number
  monthlyFee: number
  performanceFee: number
  totalGFIRemuneration: number
  netProfitAfterManagement: number
  clientWithdrawal: number
  reinvestment: number
  finalCapital: number
}

export function calculateMonthData(input: MonthCalcInput): MonthCalcOutput {
  const {
    capitalBase,
    grossReturnPercent,
    platformFeePercent,
    monthlyFeePercent,
    monthlyFeeFixed,
    strategy,
    customConfig,
    monthIndex,
  } = input

  // Retorno bruto
  const grossReturn = capitalBase * (grossReturnPercent / 100)

  // Fee mensal: fixo tem prioridade sobre percentual; % incide sobre o retorno bruto do mês
  const monthlyFee = monthlyFeeFixed != null
    ? monthlyFeeFixed
    : grossReturn * (monthlyFeePercent / 100)

  // Lucro líquido = retorno bruto − fee mensal
  const netProfit = grossReturn - monthlyFee

  // Performance removida — sempre zero
  const performanceFee = 0

  // Lucro disponível para distribuição ao cliente
  const netProfitAfterManagement = Math.max(0, netProfit)

  // Distribuição por estratégia → saque BRUTO (antes da taxa de plataforma)
  let withdrawalGross = 0
  let reinvestment = 0

  switch (strategy) {
    case '40_60':
      withdrawalGross = netProfitAfterManagement * 0.4
      reinvestment = netProfitAfterManagement * 0.6
      break

    case '100_12months':
      if (monthIndex <= 12) {
        withdrawalGross = 0
        reinvestment = netProfitAfterManagement
      } else {
        withdrawalGross = netProfitAfterManagement * 0.4
        reinvestment = netProfitAfterManagement * 0.6
      }
      break

    case '100_60months':
      withdrawalGross = 0
      reinvestment = netProfitAfterManagement
      break

    case 'total_withdrawal':
      withdrawalGross = netProfitAfterManagement
      reinvestment = 0
      break

    case 'custom':
      if (customConfig) {
        const inFullReinvest =
          customConfig.fullReinvestmentMonths != null &&
          monthIndex <= customConfig.fullReinvestmentMonths

        if (inFullReinvest) {
          withdrawalGross = 0
          reinvestment = netProfitAfterManagement
        } else {
          const totalPercent = customConfig.withdrawalPercent + customConfig.reinvestmentPercent
          const scale = totalPercent > 0 ? 100 / totalPercent : 1
          withdrawalGross =
            netProfitAfterManagement * ((customConfig.withdrawalPercent * scale) / 100)
          reinvestment =
            netProfitAfterManagement * ((customConfig.reinvestmentPercent * scale) / 100)
        }
      }
      break
  }

  // Taxa da plataforma: cobrada APENAS sobre o valor sacado
  const platformFee = withdrawalGross * (platformFeePercent / 100)

  // Saque líquido = o que o cliente efetivamente recebe
  const clientWithdrawal = withdrawalGross - platformFee

  // Total remuneração GFI = fee mensal + taxa plataforma (performance removida)
  const totalGFIRemuneration = monthlyFee + platformFee

  const finalCapital = capitalBase + reinvestment

  return {
    grossReturn,
    platformFee,
    netProfit,
    monthlyFee,
    performanceFee,
    totalGFIRemuneration,
    netProfitAfterManagement,
    clientWithdrawal,
    reinvestment,
    finalCapital,
  }
}

// ─── Gerar label do mês ───────────────────────────────────────────────────────
export function getMonthLabel(year: number, month: number): string {
  const date = new Date(year, month - 1, 1)
  return format(date, "MMM/yyyy", { locale: ptBR }).replace(/^\w/, c => c.toUpperCase())
}

// ─── Calcular projeção completa ───────────────────────────────────────────────
export function calculateProjection(
  client: Client,
  months = 60
): ProjectionResult {
  const rows: MonthlyProjectionRow[] = []
  let capital = client.currentCapital > 0 ? client.currentCapital : client.initialInvestment

  const startDate = parseISO(client.entryDate)
  let current = startDate

  let totalGrossReturn = 0
  let totalPlatformFee = 0
  let totalNetProfit = 0
  let totalGFIRemuneration = 0
  let totalClientWithdrawal = 0
  let totalReinvestment = 0

  for (let i = 1; i <= months; i++) {
    const calcDate = addMonths(startDate, i - 1)
    const year = calcDate.getFullYear()
    const month = calcDate.getMonth() + 1
    current = calcDate

    const result = calculateMonthData({
      capitalBase: capital,
      grossReturnPercent: client.grossReturnPercent,
      platformFeePercent: client.platformFeePercent,
      monthlyFeePercent: client.monthlyFeePercent,
      monthlyFeeFixed: client.monthlyFeeFixed,
      performanceFeePercent: 0,
      strategy: client.strategy,
      customConfig: client.customStrategyConfig,
      monthIndex: i,
      startDate: client.entryDate,
    })

    rows.push({
      monthIndex: i,
      year,
      month,
      label: getMonthLabel(year, month),
      capitalBase: capital,
      ...result,
    })

    totalGrossReturn += result.grossReturn
    totalPlatformFee += result.platformFee
    totalNetProfit += result.netProfit
    totalGFIRemuneration += result.totalGFIRemuneration
    totalClientWithdrawal += result.clientWithdrawal
    totalReinvestment += result.reinvestment

    capital = result.finalCapital
  }

  return {
    rows,
    totalGrossReturn,
    totalPlatformFee,
    totalNetProfit,
    totalGFIRemuneration,
    totalClientWithdrawal,
    totalReinvestment,
    finalCapital: capital,
  }
}

// ─── Calcular cenários para comparação ───────────────────────────────────────
export function calculateAllScenarios(input: SimulatorInput): ScenarioResult[] {
  const strategies: Strategy[] = ['40_60', '100_12months', '100_60months', 'total_withdrawal']
  if (input.strategy === 'custom') strategies.push('custom')

  const labels: Record<Strategy, string> = {
    '40_60': '40% Saque / 60% Reinvest.',
    '100_12months': '100% Reinvest. 12 meses',
    '100_60months': '100% Reinvest. 60 meses',
    'total_withdrawal': 'Saque Total Mensal',
    'custom': 'Estratégia Personalizada',
  }

  return strategies.map<ScenarioResult>(strategy => {
    const rows: MonthlyProjectionRow[] = []
    let capital = input.initialInvestment

    let totalWithdrawn = 0
    let totalReinvested = 0
    let totalGFIRemuneration = 0
    let totalNetProfit = 0

    for (let i = 1; i <= input.months; i++) {
      const date = addMonths(new Date(), i - 1)
      const year = date.getFullYear()
      const month = date.getMonth() + 1

      const result = calculateMonthData({
        capitalBase: capital,
        grossReturnPercent: input.grossReturnPercent,
        platformFeePercent: input.platformFeePercent,
        monthlyFeePercent: input.monthlyFeePercent,
        performanceFeePercent: 0,
        strategy,
        customConfig: input.customConfig,
        monthIndex: i,
        startDate: new Date().toISOString(),
      })

      rows.push({
        monthIndex: i,
        year,
        month,
        label: getMonthLabel(year, month),
        capitalBase: capital,
        ...result,
      })

      totalWithdrawn += result.clientWithdrawal
      totalReinvested += result.reinvestment
      totalGFIRemuneration += result.totalGFIRemuneration
      totalNetProfit += result.netProfit

      capital = result.finalCapital
    }

    return {
      strategy,
      label: labels[strategy],
      finalCapital: capital,
      totalWithdrawn,
      totalReinvested,
      totalGFIRemuneration,
      totalNetProfit,
      rows,
    }
  })
}

// ═══════════════════════════════════════════════════════════════════════════════
// MOTOR FIFO — GFI Calculadora de Investimentos
// Taxa de rendimento: 12,5% a.m.   Teto do pacote: value × 2,5
// Denominações: $1.000 | $600 | $100     Taxa de saque: 10%
// ═══════════════════════════════════════════════════════════════════════════════

const FIFO_MONTHLY_RATE = 0.125          // 12,5% ao mês
const FIFO_CEILING_MULT = 2.5            // teto = value × 2,5
const FIFO_WITHDRAWAL_TAX = 0.10         // 10% de taxa sobre saques
const FIFO_DENOMS = [1000, 600, 100] as const

let _pkgCounter = 0
function nextPkgId() {
  return `pkg_${++_pkgCounter}`
}

/** Converte um valor em pacotes (greedy) e retorna o caixa pendente */
function buyPackages(
  available: number,
  pendingCash: number,
  monthCreated: number
): { packages: FifoPackage[]; remainingCash: number } {
  let total = available + pendingCash
  const packages: FifoPackage[] = []

  for (const denom of FIFO_DENOMS) {
    while (total >= denom) {
      packages.push({
        id: nextPkgId(),
        value: denom,
        ceiling: denom * FIFO_CEILING_MULT,
        remaining: denom * FIFO_CEILING_MULT,
        amortized: 0,
        status: 'active',
        monthCreated,
      })
      total -= denom
    }
  }

  return { packages, remainingCash: Math.max(0, total) }
}

/** Rendimento bruto = soma dos values dos pacotes ativos × 12,5% */
function calcIncome(packages: FifoPackage[]): number {
  return packages
    .filter(p => p.status === 'active')
    .reduce((s, p) => s + p.value * FIFO_MONTHLY_RATE, 0)
}

/** Aplica amortização FIFO sobre os pacotes */
function applyFifo(packages: FifoPackage[], income: number): FifoPackage[] {
  let left = income
  return packages.map(p => {
    if (p.status === 'finalized' || left <= 0) return p
    const pkg = { ...p }
    if (left >= pkg.remaining) {
      left -= pkg.remaining
      pkg.amortized = pkg.ceiling
      pkg.remaining = 0
      pkg.status = 'finalized'
    } else {
      pkg.remaining -= left
      pkg.amortized += left
      left = 0
    }
    return pkg
  })
}

/** Decide quanto sacar e quanto reinvestir conforme a estratégia */
function resolveStrategy(
  month: number,
  income: number,
  cfg: FifoStrategyConfig
): { grossWithdrawn: number; toReinvest: number } {
  // Override global: iniciar 100% saque a partir do mês X
  if (cfg.fullWithdrawalStartMonth && month >= cfg.fullWithdrawalStartMonth) {
    return { grossWithdrawn: income, toReinvest: 0 }
  }

  switch (cfg.type) {
    case 'full_reinvest':
      return { grossWithdrawn: 0, toReinvest: income }

    case 'full_withdrawal':
      return { grossWithdrawn: income, toReinvest: 0 }

    case 'hybrid': {
      const pct = Math.min(100, Math.max(0, cfg.withdrawPct ?? 0)) / 100
      const gross = income * pct
      return { grossWithdrawn: gross, toReinvest: income - gross }
    }

    case 'fixed_withdrawal': {
      if (cfg.fixedStopMonth && month >= cfg.fixedStopMonth) {
        return { grossWithdrawn: 0, toReinvest: income }
      }
      let base = cfg.fixedWithdrawal ?? 0
      if (cfg.fixedAdjustPct && cfg.fixedAdjustEveryMonths && cfg.fixedAdjustEveryMonths > 0) {
        const periods = Math.floor((month - 1) / cfg.fixedAdjustEveryMonths)
        base = base * Math.pow(1 + cfg.fixedAdjustPct / 100, periods)
      }
      // Usuário informa valor LÍQUIDO → bruto = líquido / 0,9
      const grossNeeded = base / (1 - FIFO_WITHDRAWAL_TAX)
      const gross = Math.min(income, grossNeeded)
      return { grossWithdrawn: gross, toReinvest: income - gross }
    }

    case 'phased': {
      const phase1 = cfg.phasedAccumulationMonths ?? 12
      if (month <= phase1) {
        return { grossWithdrawn: 0, toReinvest: income }
      }
      // Fase 2
      const p2 = cfg.phasedPhase2Type ?? 'full_withdrawal'
      if (p2 === 'full_withdrawal') {
        return { grossWithdrawn: income, toReinvest: 0 }
      }
      if (p2 === 'hybrid') {
        const pct = Math.min(100, Math.max(0, cfg.phasedPhase2WithdrawPct ?? 50)) / 100
        const gross = income * pct
        return { grossWithdrawn: gross, toReinvest: income - gross }
      }
      // fixed_withdrawal (fase 2)
      const netFixed = cfg.phasedPhase2FixedWithdrawal ?? 0
      const grossNeeded = netFixed / (1 - FIFO_WITHDRAWAL_TAX)
      const gross = Math.min(income, grossNeeded)
      return { grossWithdrawn: gross, toReinvest: income - gross }
    }

    default:
      return { grossWithdrawn: 0, toReinvest: income }
  }
}

/** Simulação FIFO completa */
export function runFifoSimulation(input: FifoSimulatorInput): FifoSimulationResult {
  const {
    initialInvestment,
    months,
    extraAporteMonths,
    extraAporteAmount,
    strategyConfig,
  } = input

  _pkgCounter = 0

  // Compra pacotes com o aporte inicial
  let { packages, remainingCash: pendingCash } = buyPackages(initialInvestment, 0, 0)

  const rows: FifoMonthRow[] = []
  let totalNetWithdrawn = 0
  let totalGrossWithdrawn = 0

  // Data base: Jan/2024 para fins de label
  const BASE_YEAR = new Date().getFullYear()
  const BASE_MONTH = new Date().getMonth() // 0-indexed

  for (let m = 1; m <= months; m++) {
    // Aporte extra nos primeiros N meses
    if (m <= extraAporteMonths && extraAporteAmount > 0) {
      const { packages: newPkgs, remainingCash: newPending } = buyPackages(
        extraAporteAmount,
        pendingCash,
        m
      )
      packages = [...packages, ...newPkgs]
      pendingCash = newPending
    }

    // Rendimento do mês
    const income = calcIncome(packages)

    // Estratégia: quanto sacar / reinvestir
    const { grossWithdrawn, toReinvest } = resolveStrategy(m, income, strategyConfig)
    const netWithdrawn = grossWithdrawn * (1 - FIFO_WITHDRAWAL_TAX)

    // Amortização FIFO
    packages = applyFifo(packages, income)

    // Reinvestimento → novos pacotes
    if (toReinvest > 0) {
      const { packages: reinvestPkgs, remainingCash: newPending } = buyPackages(
        toReinvest,
        pendingCash,
        m
      )
      packages = [...packages, ...reinvestPkgs]
      pendingCash = newPending
    } else if (toReinvest === 0) {
      // Sem reinvestimento, o caixa pendente permanece
    }

    totalNetWithdrawn += netWithdrawn
    totalGrossWithdrawn += grossWithdrawn

    const activePackages = packages.filter(p => p.status === 'active').length
    const activeCapital = packages
      .filter(p => p.status === 'active')
      .reduce((s, p) => s + p.value, 0)

    // Label do mês
    const d = new Date(BASE_YEAR, BASE_MONTH + m - 1, 1)
    const label = format(d, "MMM/yyyy", { locale: ptBR })
      .replace(/^\w/, c => c.toUpperCase())

    rows.push({
      month: m,
      year: d.getFullYear(),
      label,
      income,
      reinvested: toReinvest,
      grossWithdrawn,
      netWithdrawn,
      activePackages,
      activeCapital,
      pendingCash,
    })
  }

  const finalActiveCapital = packages
    .filter(p => p.status === 'active')
    .reduce((s, p) => s + p.value, 0)
  const currentMonthlyIncome = finalActiveCapital * FIFO_MONTHLY_RATE

  return {
    rows,
    finalActiveCapital,
    currentMonthlyIncome,
    totalNetWithdrawn,
    totalGrossWithdrawn,
  }
}

