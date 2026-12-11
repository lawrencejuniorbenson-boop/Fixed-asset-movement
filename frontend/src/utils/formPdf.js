// Builds the Official Fixed Asset Movement Form as a real PDF file and
// downloads it. Works at any stage: the document states the request's status
// at the time of download, so an in-progress copy can never pass for a
// completed one. Only recorded data is printed; blanks stay blank.
import { statusLabel } from '../lib/workflow'
import { formatDate, formatDateTime } from '../lib/format'

const NAVY = [15, 26, 56]
const ROYAL = [42, 81, 209]
const GREY = [100, 112, 135]
const LINE = [190, 198, 214]

// jsPDF's built-in fonts only cover Latin-1; replace anything else.
const clean = (v) =>
  String(v ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/→/g, '->')
    .replace(/…/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '')

export async function downloadMovementFormPdf(request, generatedBy) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const r = request
  const task = r.transport_task || null
  const isIt = r.fulfillment_type === 'it'
  const complete = r.status === 'closed'
  const now = new Date()

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const M = 15 // margin
  let y = 16

  // ── Header ────────────────────────────────────────────────────────────────
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, W, 26, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text('FIXED ASSET MOVEMENT FORM', M, 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text('Asset Management & Archives Department', M, 18)
  doc.setFont('courier', 'bold')
  doc.setFontSize(12)
  doc.text(clean(r.reference_no), W - M, 12, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(`Submitted ${clean(formatDateTime(r.created_at))}`, W - M, 18, { align: 'right' })
  y = 33

  // ── Status at download ────────────────────────────────────────────────────
  const statusText = r.status === 'closed' ? 'Completed - register updated and closed' : statusLabel(r.status, r.fulfillment_type)
  doc.setDrawColor(...(complete ? [16, 150, 100] : r.status === 'rejected' ? [200, 40, 40] : [210, 150, 20]))
  doc.setFillColor(...(complete ? [236, 250, 244] : r.status === 'rejected' ? [253, 238, 238] : [255, 248, 230]))
  doc.roundedRect(M, y, W - 2 * M, complete ? 11 : 15, 1.5, 1.5, 'FD')
  doc.setTextColor(...NAVY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text(`Status at download: ${clean(statusText)}`, M + 4, y + 5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...GREY)
  doc.text(`Generated ${clean(formatDateTime(now))}${generatedBy ? ` by ${clean(generatedBy)}` : ''}`, M + 4, y + 9.2)
  if (!complete) {
    doc.text(
      r.status === 'rejected'
        ? 'This request was rejected. It is not an authorization to move the assets.'
        : r.status === 'withdrawn'
        ? 'This request was withdrawn by the requester. It is not an authorization to move the assets.'
        : 'This request is not yet complete. Blank approval fields below have not been approved yet.',
      M + 4, y + 12.8
    )
  }
  y += complete ? 17 : 21

  // ── Fields ────────────────────────────────────────────────────────────────
  const field = (label, value, x, width, yy) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...GREY)
    doc.text(label.toUpperCase(), x, yy)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...NAVY)
    const lines = doc.splitTextToSize(clean(value) || '-', width)
    doc.text(lines, x, yy + 4.6)
    const h = 4.6 + (lines.length - 1) * 4.2
    doc.setDrawColor(...LINE)
    doc.setLineDashPattern([0.6, 0.8], 0)
    doc.line(x, yy + h + 1.4, x + width, yy + h + 1.4)
    doc.setLineDashPattern([], 0)
    return h + 5.2
  }
  const half = (W - 2 * M - 8) / 2
  const pair = (l1, v1, l2, v2) => {
    const h = Math.max(field(l1, v1, M, half, y), field(l2, v2, M + half + 8, half, y))
    y += h
  }
  const full = (l, v) => { y += field(l, v, M, W - 2 * M, y) }

  full('Present location of the asset', r.present_location)
  full('New location of the asset', r.new_location)
  full('Purpose for the movement', r.purpose)
  pair('Officer doing the movement', r.officer_doing_movement, 'Signature', r.signature_requester)
  pair('Authorized by (named on form)', r.authorized_by, 'Requested move date', formatDate(r.movement_date))
  pair('Requested by', [r.requester_name, r.requester_department].filter(Boolean).join(', '), 'Priority / handled by', `${r.priority || 'Normal'} / ${isIt ? 'IT pool' : 'Transport pool'}`)

  // ── Asset schedule ────────────────────────────────────────────────────────
  const items = [...(r.items || [])]
  const lateItems = items.filter((it) => it.added_after_approval)
  const rows = items.map((it, i) => [String(it.item_no || i + 1), clean(it.name_of_asset).toUpperCase() + (it.added_after_approval ? ' *' : ''), clean(it.asset_code)])
  while (rows.length < 10) rows.push([String(rows.length + 1), '', ''])
  autoTable(doc, {
    startY: y + 2,
    head: [['No.', 'NAME OF ASSET', 'ASSET CODE']],
    body: rows,
    margin: { left: M, right: M, bottom: 16 },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, textColor: NAVY, lineColor: [120, 130, 150], lineWidth: 0.2, cellPadding: 1.3, minCellHeight: 5.6 },
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 14, halign: 'center' }, 2: { cellWidth: 55, font: 'courier' } }
  })
  y = doc.lastAutoTable.finalY + 6
  if (lateItems.length) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(7.8)
    doc.setTextColor(150, 100, 10)
    const note = '* Added after approval: ' + lateItems.map((it) =>
      `${clean(it.name_of_asset)} (${clean(formatDateTime(it.created_at))}${it.added_by_name ? `, by ${clean(it.added_by_name)}` : ''})`).join('; ') +
      '. Not part of the approved list.'
    const lines = doc.splitTextToSize(note, W - 2 * M)
    doc.text(lines, M, y - 2)
    y += lines.length * 3.4
  }

  // ── Approvals ─────────────────────────────────────────────────────────────
  const section = (title) => {
    if (y > 262) { doc.addPage(); y = 18 }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(...ROYAL)
    doc.text(title, M, y)
    y += 2
  }
  section('APPROVALS')
  const approvals = [
    ['Department head approval', r.head_approved_name, r.head_approved_at, r.head_remarks],
    ['AMA verification & authorization', r.ama_head_name || r.ama_officer_name, r.ama_head_approved_at || r.ama_officer_approved_at, r.ama_head_remarks || r.ama_officer_remarks],
    ['Register update & closure (AMA)', r.ama_closed_name, r.ama_closed_at, r.ama_closing_remarks]
  ]
  if (r.status === 'rejected') approvals.push(['REJECTED', r.rejected_by_name, r.rejected_at, r.rejection_remarks])
  autoTable(doc, {
    startY: y + 1,
    head: [['Stage', 'Name / signature', 'Date', 'Remarks']],
    body: approvals.map(([s, n, d, rm]) => [s, clean(n) || (['rejected', 'withdrawn'].includes(r.status) ? 'Not approved' : 'Not yet approved'), d ? clean(formatDateTime(d)) : '-', clean(rm) || '-']),
    margin: { left: M, right: M, bottom: 16 },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.3, textColor: NAVY, lineColor: [120, 130, 150], lineWidth: 0.2, cellPadding: 1.5 },
    headStyles: { fillColor: [232, 237, 251], textColor: NAVY, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' }, 1: { cellWidth: 38 }, 2: { cellWidth: 40 } },
    didParseCell: (d) => {
      if (d.section === 'body' && d.column.index === 1 && /^Not (yet )?approved$/.test(d.cell.raw)) d.cell.styles.textColor = [170, 120, 10]
    }
  })
  y = doc.lastAutoTable.finalY + 6

  // ── Transport / IT ────────────────────────────────────────────────────────
  section(isIt ? 'IT MOVE' : 'TRANSPORT')
  const tv = (v) => clean(v) || '-'
  autoTable(doc, {
    startY: y + 1,
    body: task
      ? [
          ['Officer', tv(task.assigned_officer_name), 'Scheduled date', task.scheduled_date ? clean(formatDate(task.scheduled_date)) : '-'],
          [isIt ? 'Carrier / vehicle' : 'Vehicle details', tv(task.vehicle_details), 'Vehicle number', tv(task.vehicle_number)],
          ['Driver / contractor', tv(task.driver_name || task.vendor_name), 'Picked up by', tv(task.transport_started_name)],
          ['Delivered', task.completed_at ? clean(formatDateTime(task.completed_at)) : '-', 'Delivered by', tv(task.transport_completed_name)],
          ['Delivery notes', { content: tv(task.completion_notes), colSpan: 3 }]
        ]
      : [[{ content: r.status === 'withdrawn' ? 'No move: the request was withdrawn.' : r.status === 'rejected' ? 'No move: the request was rejected.' : 'Not scheduled yet. The move is created when the AMA pool authorizes the request.', colSpan: 4 }]],
    margin: { left: M, right: M, bottom: 16 },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.3, textColor: NAVY, lineColor: [120, 130, 150], lineWidth: 0.2, cellPadding: 1.5 },
    columnStyles: { 0: { cellWidth: 34, fontStyle: 'bold', fillColor: [244, 246, 251] }, 2: { cellWidth: 32, fontStyle: 'bold', fillColor: [244, 246, 251] } }
  })

  // ── Footer on every page ──────────────────────────────────────────────────
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    const H = doc.internal.pageSize.getHeight()
    doc.setDrawColor(...LINE)
    doc.line(M, H - 12, W - M, H - 12)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...GREY)
    doc.text(`${clean(r.reference_no)} - generated ${clean(formatDateTime(now))} - status: ${clean(statusText)}`, M, H - 7.5)
    doc.text(`Page ${i} of ${pages}`, W - M, H - 7.5, { align: 'right' })
  }

  doc.setProperties({ title: `Fixed Asset Movement Form ${r.reference_no}`, subject: 'Fixed asset movement', creator: 'Asset Movement' })
  doc.save(`Fixed_Asset_Movement_Form_${clean(r.reference_no) || r.id}.pdf`)
}
