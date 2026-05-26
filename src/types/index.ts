// ─── Autenticação ───────────────────────────────────────────────────────────
/** Roles do sistema.
 * - admin_master: acesso total.
 * - admin_view: consulta admin, sem cliente.
 * - client: área do cliente, sem admin.
 * - socio_view: área do cliente + consulta admin (clientId obrigatório).
 */
export type UserRole = 'admin_master' | 'admin_view' | 'client' | 'socio_view'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  /** Array de roles adicionais — permite dupla visão (ex: ["client", "admin_view"]) */
  roles?: UserRole[]
  clientId?: string   // preenchido para usuários do tipo 'client'
  /** Permissões granulares extras (ex: ['admin_read'] → cliente com acesso admin somente leitura) */
  permissions?: string[]
  avatar?: string
  active: boolean
  // Soft delete
  isDeleted?: boolean
  deletedAt?: string
  deletedBy?: string
  deletedByName?: string
}

export interface LoginCredentials {
  email: string
  password: string
}

// ─── Estratégias de investimento ─────────────────────────────────────────────
export type Strategy =
  | '40_60'
  | '100_12months'
  | '100_60months'
  | 'total_withdrawal'
  | 'custom'

export const STRATEGY_LABELS: Record<Strategy, string> = {
  '40_60': '40/60 — Saque 40% / Reinvestimento 60%',
  '100_12months': '100% Reinvestimento por 12 meses, depois 40/60',
  '100_60months': '100% Reinvestimento por 60 meses',
  'total_withdrawal': 'Saque Total Mensal',
  'custom': 'Estratégia Personalizada',
}

export interface CustomStrategyConfig {
  withdrawalPercent: number      // % do lucro para saque do cliente
  reinvestmentPercent: number    // % do lucro para reinvestimento
  fullReinvestmentMonths?: number // meses iniciais de reinvestimento total
}

// ─── Configuração do cliente ─────────────────────────────────────────────────
export type ClientStatus = 'active' | 'inactive' | 'pending'

export interface Client {
  id: string
  name: string
  cpfCnpj?: string
  phone?: string
  email?: string
  entryDate: string               // ISO date "YYYY-MM-DD"
  initialInvestment: number       // R$
  currentCapital: number          // R$ capital atual (atualizado a cada fechamento)
  strategy: Strategy
  grossReturnPercent: number      // % retorno mensal
  platformFeePercent: number      // % taxa saque plataforma
  monthlyFeePercent: number       // % fee mensal sobre a base configurada
  monthlyFeeFixed?: number        // fee fixo em R$
  monthlyFeeType?: 'fixed' | 'percent'  // tipo de fee mensal
  monthlyFeeCalculationBase?: 'capital' | 'monthly_return' | 'withdrawal'  // base de cálculo do fee %
  performanceFeePercent?: number  // legado — não utilizado nos novos cálculos
  capitalDevolutionReinvested: boolean  // devolução de 5% entra no reinvestimento?
  customStrategyConfig?: CustomStrategyConfig
  status: ClientStatus
  notes?: string
  // Referência ao usuário vinculado (preenchido via auto-cadastro)
  userId?: string
  // Soft delete
  isDeleted?: boolean
  deletedAt?: string
  deletedBy?: string
  deletedByName?: string
  // Auditoria
  createdBy?: string
  createdByName?: string
  updatedBy?: string
  updatedByName?: string
  createdAt: string
  updatedAt: string
}

// ─── Projeção mensal ──────────────────────────────────────────────────────────
export interface MonthlyProjectionRow {
  monthIndex: number   // 1, 2, 3...
  year: number
  month: number        // 1-12
  label: string        // "Jan/2024"
  capitalBase: number
  grossReturn: number
  platformFee: number
  netProfit: number
  monthlyFee: number
  performanceFee?: number          // legado — sempre 0 nos novos cálculos
  totalGFIRemuneration: number
  netProfitAfterManagement: number
  clientWithdrawal: number
  reinvestment: number
  finalCapital: number
}

export interface ProjectionResult {
  rows: MonthlyProjectionRow[]
  totalGrossReturn: number
  totalPlatformFee: number
  totalNetProfit: number
  totalGFIRemuneration: number
  totalClientWithdrawal: number
  totalReinvestment: number
  finalCapital: number
}

// ─── Fechamento mensal ────────────────────────────────────────────────────────
export type ClosingStatus = 'pending' | 'partial' | 'completed' | 'review' | 'cancelled' | 'reversed'

export const CLOSING_STATUS_LABELS: Record<ClosingStatus, string> = {
  pending: 'Pendente',
  partial: 'Parcial',
  completed: 'Concluído',
  review: 'Revisar',
  cancelled: 'Cancelado',
  reversed: 'Estornado',
}

export interface MonthlyClosing {
  id: string
  clientId: string
  clientName: string
  referenceMonth: string     // "YYYY-MM"
  status: ClosingStatus
  notes?: string

  // ── Campos principais (sistema atualizado) ────────────────────────────────
  monthlyReturnAmount?: number          // Retorno Mensal (R$)
  platformFeePercent?: number           // % Taxa saque plataforma
  platformFeeAmount?: number            // R$ Taxa saque plataforma calculada
  monthlyFeeType?: 'fixed' | 'percent'
  monthlyFeeCalculationBase?: 'capital' | 'monthly_return' | 'withdrawal'
  monthlyFeePercent?: number
  monthlyFeeFixed?: number
  monthlyFeeAmount?: number             // R$ Fee Mensal calculado
  totalGFIRemuneration?: number
  realizedWithdrawal: number
  realizedReinvestment: number
  capitalBeforeClosing?: number         // Capital antes do fechamento
  capitalAfterClosing?: number          // Capital após reinvestimento

  // ── Campos legados (backward compat com dados antigos) ────────────────────
  capitalBase?: number
  projectedReturn?: number
  realizedReturn?: number
  platformFee?: number
  netRealProfit?: number
  monthlyFee?: number
  performanceFee?: number
  newCapital?: number

  // ── Data real do lançamento e taxa de saque ──────────────────────────────
  closingDate?: string               // YYYY-MM-DD — data real do lançamento (obrigatório nos novos)
  closingCurrentCapital?: number     // Capital Atual manual informado no fechamento (não calculado)
  withdrawalFeeType?: 'ten_percent' | 'two_percent'  // tipo de taxa de saque
  withdrawalFeePercent?: number      // 10 ou 2
  netWithdrawal?: number             // saque líquido após taxa de plataforma

  attachment?: string        // URL do comprovante
  // Campos de retificação
  isRectification?: boolean
  rectifiesClosingId?: string
  rectificationReason?: string
  completedAt?: string
  completedBy?: string
  completedByName?: string
  // Campos de estorno / cancelamento
  reversedAt?: string
  reversedBy?: string
  reversedByName?: string
  reversalReason?: string
  isDeleted?: boolean
  deletedAt?: string
  deletedBy?: string
  deletedByName?: string
  // Auditoria
  createdBy?: string
  createdByName?: string
  updatedBy?: string
  updatedByName?: string
  createdAt: string
  updatedAt: string
}

// ─── Extrato operacional ──────────────────────────────────────────────────────
export type OperationalActionType =
  | 'client_registration'
  | 'client_updated'
  | 'strategy_change'
  | 'monthly_closing'
  | 'closing_reversed'
  | 'closing_cancelled'
  | 'withdrawal'
  | 'reinvestment'
  | 'manual_adjustment'
  | 'fee_change'
  | 'report_generated'
  | 'capital_update'

export const ACTION_TYPE_LABELS: Record<OperationalActionType, string> = {
  client_registration: 'Cadastro de Cliente',
  client_updated: 'Edição de Cliente',
  strategy_change: 'Alteração de Estratégia',
  monthly_closing: 'Fechamento Mensal',
  closing_reversed: 'Estorno de Fechamento',
  closing_cancelled: 'Cancelamento de Fechamento',
  withdrawal: 'Saque',
  reinvestment: 'Reinvestimento / Reaporte',
  manual_adjustment: 'Ajuste Manual',
  fee_change: 'Alteração de Taxa',
  report_generated: 'Relatório Gerado',
  capital_update: 'Atualização de Capital',
}

export interface OperationalEntry {
  id: string
  date: string    // "YYYY-MM-DD"
  time: string    // "HH:mm"
  userId: string
  userName: string
  clientId?: string
  clientName?: string
  actionType: OperationalActionType
  description: string
  amount?: number
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
export interface DashboardStats {
  totalUnderManagement: number
  totalClients: number
  activeClients: number
  totalProjectedProfit: number
  totalWithdrawn: number
  totalReinvested: number
  totalGFIRemuneration: number
  pendingClosings: number
  completedClosings: number
  monthlyEvolution: { label: string; capital: number; withdrawn: number }[]
}

// ─── Simulador legado (manter compatibilidade) ────────────────────────────────
export interface SimulatorInput {
  initialInvestment: number
  months: number
  strategy: Strategy
  grossReturnPercent: number
  platformFeePercent: number
  monthlyFeePercent: number
  performanceFeePercent?: number    // legado — ignorado nos novos cálculos
  customConfig?: CustomStrategyConfig
}

export interface ScenarioResult {
  strategy: Strategy
  label: string
  finalCapital: number
  totalWithdrawn: number
  totalReinvested: number
  totalGFIRemuneration: number
  totalNetProfit: number
  rows: MonthlyProjectionRow[]
}

// ─── Simulador FIFO (novo motor de cálculo) ───────────────────────────────────
export type FifoStrategy =
  | 'full_reinvest'
  | 'hybrid'
  | 'fixed_withdrawal'
  | 'phased'
  | 'full_withdrawal'

export const FIFO_STRATEGY_LABELS: Record<FifoStrategy, string> = {
  full_reinvest: '100% Reinvestimento',
  hybrid: 'Híbrido (% saque / % reinvest.)',
  fixed_withdrawal: 'Saque Fixo Mensal',
  phased: 'Faseado (acumulação → saque)',
  full_withdrawal: '100% Saque',
}

export interface FifoPackage {
  id: string
  value: number        // 1000, 600 ou 100
  ceiling: number      // value × 2,5
  remaining: number    // saldo até o teto (inicia = ceiling)
  amortized: number    // total amortizado
  status: 'active' | 'finalized'
  monthCreated: number
}

export interface FifoStrategyConfig {
  type: FifoStrategy
  // Híbrido
  withdrawPct?: number              // % do rendimento a sacar (0-100)
  // Saque fixo
  fixedWithdrawal?: number          // valor líquido fixo mensal (USD)
  fixedAdjustPct?: number           // % de reajuste periódico
  fixedAdjustEveryMonths?: number   // a cada N meses reajusta
  fixedStopMonth?: number           // para saque no mês X (100% reinvest depois)
  // Faseado
  phasedAccumulationMonths?: number // meses de acumulação (fase 1)
  phasedPhase2Type?: 'full_withdrawal' | 'hybrid' | 'fixed_withdrawal'
  phasedPhase2WithdrawPct?: number
  phasedPhase2FixedWithdrawal?: number
  // Override: iniciar 100% saque a partir do mês X
  fullWithdrawalStartMonth?: number
}

export interface FifoSimulatorInput {
  initialInvestment: number     // USD
  months: number                // 1–120
  usdToBrl: number              // cotação R$/USD (exibição)
  extraAporteMonths: number     // quantos meses haverá aporte extra
  extraAporteAmount: number     // valor por mês (USD)
  strategyConfig: FifoStrategyConfig
}

export interface FifoMonthRow {
  month: number
  year: number
  label: string         // "Jan/2024"
  income: number        // rendimento bruto do mês
  reinvested: number    // valor reinvestido (compra de pacotes)
  grossWithdrawn: number
  netWithdrawn: number  // grossWithdrawn × 0.90
  activePackages: number
  activeCapital: number // soma dos values dos pacotes ativos
  pendingCash: number   // caixa pendente abaixo de $100
}

export interface FifoSimulationResult {
  rows: FifoMonthRow[]
  finalActiveCapital: number
  currentMonthlyIncome: number
  totalNetWithdrawn: number
  totalGrossWithdrawn: number
}

// ─── Gestão de usuários ───────────────────────────────────────────────────────
export interface UserRecord extends User {
  password: string
}

// ─── Auditoria ────────────────────────────────────────────────────────────────
export type AuditEntityType =
  | 'client'
  | 'closing'
  | 'user'
  | 'document'
  | 'system'

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'deactivate'
  | 'complete'
  | 'rectify'
  | 'reverse'
  | 'cancel'
  | 'login'
  | 'logout'
  | 'export'
  | 'upload'
  | 'reset'

export interface AuditLog {
  id: string
  userId: string
  userName: string
  userEmail?: string
  action: AuditAction
  entityType: AuditEntityType
  entityId?: string
  entityName?: string
  description: string
  before?: Record<string, unknown>
  after?: Record<string, unknown>
  metadata?: Record<string, unknown>
  createdAt: string   // ISO string
}

// ─── Documentos (Firebase Storage + Firestore) ────────────────────────────────
export type DocumentType =
  | 'comprovante_saque'
  | 'extrato'
  | 'contrato'
  | 'relatorio'
  | 'outros'

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  comprovante_saque: 'Comprovante de Saque',
  extrato: 'Extrato',
  contrato: 'Contrato',
  relatorio: 'Relatório',
  outros: 'Outros',
}

export interface StoredDocument {
  id: string
  clientId: string
  closingId?: string
  type: DocumentType
  name: string
  url: string
  storagePath: string
  sizeBytes?: number
  createdAt: string
  createdBy: string
  createdByName: string
}

// ─── Termos e aceites ─────────────────────────────────────────────────────────
export type AcceptanceType = 'termos_uso' | 'politica_privacidade' | 'disclaimer_investimento'

export interface Acceptance {
  id: string
  userId: string
  type: AcceptanceType
  version: string
  acceptedAt: string
  userAgent?: string
}

// ─── Campos de auditoria nos documentos Firestore ─────────────────────────────
// Adicionados a Client e MonthlyClosing
export interface AuditFields {
  createdBy?: string      // uid do criador
  createdByName?: string  // nome do criador
  updatedBy?: string      // uid do último editor
  updatedByName?: string  // nome do último editor
}

// ─── MonthlyClosing — campos extras de retificação ───────────────────────────
// Adicionados ao tipo MonthlyClosing (extensão via declaração)
export interface ClosingRectificationFields {
  isRectification?: boolean
  rectifiesClosingId?: string
  rectificationReason?: string
  completedAt?: string
  completedBy?: string
  completedByName?: string
}

// ─── Configurações globais ────────────────────────────────────────────────────
export interface GlobalSettings {
  id: string
  maintenanceMode: boolean
  termsVersion: string
  privacyVersion: string
  disclaimerVersion: string
  updatedAt: string
  updatedBy: string
}
