// ─── Serviço de Exportação PDF / Excel ────────────────────────────────────────
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import type { Client, MonthlyClosing, AuditLog } from '../types'

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatCurrencyBr(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}
function formatDate(iso: string): string {
  return iso ? iso.slice(0, 10).split('-').reverse().join('/') : ''
}

// ── PDF ───────────────────────────────────────────────────────────────────────

export function exportClientsPDF(clients: Client[]): void {
  const pdf = new jsPDF({ orientation: 'landscape' })
  pdf.setFontSize(14)
  pdf.text('GFI Gestão — Clientes', 14, 16)
  pdf.setFontSize(9)
  pdf.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 22)

  autoTable(pdf, {
    startY: 27,
    head: [['Nome', 'CPF/CNPJ', 'Capital Atual', 'Estratégia', 'Ret. %', 'Status', 'Cadastro']],
    body: clients.map(c => [
      c.name,
      c.cpfCnpj ?? '—',
      formatCurrencyBr(c.currentCapital),
      c.strategy,
      `${c.grossReturnPercent}%`,
      c.status,
      formatDate(c.createdAt),
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [10, 36, 99] }, // navy
  })

  pdf.save(`gfi-clientes-${new Date().toISOString().slice(0, 10)}.pdf`)
}

export function exportClosingsPDF(closings: MonthlyClosing[], clientName?: string): void {
  const pdf = new jsPDF({ orientation: 'landscape' })
  const title = clientName
    ? `GFI Gestão — Fechamentos de ${clientName}`
    : 'GFI Gestão — Fechamentos Mensais'
  pdf.setFontSize(14)
  pdf.text(title, 14, 16)
  pdf.setFontSize(9)
  pdf.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 22)

  autoTable(pdf, {
    startY: 27,
    head: [['Cliente', 'Mês Ref.', 'Capital Base', 'Ret. Realizado', 'Saque', 'Reinvest.', 'Status']],
    body: closings.map(fc => [
      fc.clientName,
      fc.referenceMonth,
      formatCurrencyBr(fc.capitalBeforeClosing ?? fc.capitalBase ?? 0),
      formatCurrencyBr(fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0),
      formatCurrencyBr(fc.realizedWithdrawal),
      formatCurrencyBr(fc.realizedReinvestment),
      fc.status,
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [10, 36, 99] },
  })

  pdf.save(`gfi-fechamentos-${new Date().toISOString().slice(0, 10)}.pdf`)
}

export function exportAuditPDF(logs: AuditLog[]): void {
  const pdf = new jsPDF({ orientation: 'landscape' })
  pdf.setFontSize(14)
  pdf.text('GFI Gestão — Log de Auditoria', 14, 16)
  pdf.setFontSize(9)
  pdf.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 22)

  autoTable(pdf, {
    startY: 27,
    head: [['Data/Hora', 'Usuário', 'Ação', 'Entidade', 'Descrição']],
    body: logs.map(l => [
      l.createdAt ? new Date(l.createdAt).toLocaleString('pt-BR') : '—',
      l.userName,
      l.action,
      l.entityName ?? l.entityType,
      l.description,
    ]),
    styles: { fontSize: 7 },
    headStyles: { fillColor: [10, 36, 99] },
    columnStyles: { 4: { cellWidth: 'wrap' } },
  })

  pdf.save(`gfi-auditoria-${new Date().toISOString().slice(0, 10)}.pdf`)
}

// ── Excel (XLSX) ──────────────────────────────────────────────────────────────

export function exportClientsXLSX(clients: Client[]): void {
  const rows = clients.map(c => ({
    'Nome':           c.name,
    'CPF/CNPJ':       c.cpfCnpj ?? '',
    'E-mail':         c.email ?? '',
    'Telefone':       c.phone ?? '',
    'Capital Atual':  c.currentCapital,
    'Inv. Inicial':   c.initialInvestment,
    'Estratégia':     c.strategy,
    'Ret. Bruto %':   c.grossReturnPercent,
    'Taxa Plataforma %': c.platformFeePercent,
    'Fee Mensal %':   c.monthlyFeePercent,
    'Status':         c.status,
    'Cadastro':       formatDate(c.createdAt),
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Clientes')
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  saveAs(
    new Blob([buf], { type: 'application/octet-stream' }),
    `gfi-clientes-${new Date().toISOString().slice(0, 10)}.xlsx`
  )
}

export function exportClosingsXLSX(closings: MonthlyClosing[]): void {
  const rows = closings.map(fc => ({
    'Cliente':       fc.clientName,
    'Mês Ref.':      fc.referenceMonth,
    'Capital Base':  fc.capitalBase,
    'Ret. Previsto': fc.projectedReturn,
    'Ret. Realizado': fc.realizedReturn,
    'Taxa Plataforma': fc.platformFee,
    'Lucro Líq.':    fc.netRealProfit,
    'Fee Mensal':    fc.monthlyFee,
    'Perf. Fee':     fc.performanceFee,
    'Total GFI':     fc.totalGFIRemuneration,
    'Saque Cliente': fc.realizedWithdrawal,
    'Reinvestimento': fc.realizedReinvestment,
    'Novo Capital':  fc.newCapital,
    'Status':        fc.status,
    'Notas':         fc.notes ?? '',
    'Criado em':     formatDate(fc.createdAt),
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Fechamentos')
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  saveAs(
    new Blob([buf], { type: 'application/octet-stream' }),
    `gfi-fechamentos-${new Date().toISOString().slice(0, 10)}.xlsx`
  )
}

export function exportAuditXLSX(logs: AuditLog[]): void {
  const rows = logs.map(l => ({
    'Data/Hora':   l.createdAt ? new Date(l.createdAt).toLocaleString('pt-BR') : '',
    'Usuário':     l.userName,
    'E-mail':      l.userEmail ?? '',
    'Ação':        l.action,
    'Tipo Entidade': l.entityType,
    'ID Entidade': l.entityId ?? '',
    'Entidade':    l.entityName ?? '',
    'Descrição':   l.description,
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Auditoria')
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  saveAs(
    new Blob([buf], { type: 'application/octet-stream' }),
    `gfi-auditoria-${new Date().toISOString().slice(0, 10)}.xlsx`
  )
}
