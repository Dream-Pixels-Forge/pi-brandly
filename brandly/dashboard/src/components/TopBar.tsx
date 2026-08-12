import { useState } from 'react'
import { runPhase, approvePhase, cancelProject } from '../api/client'
import type { Project } from '../types'

interface Props {
  project: Project
  onRefresh?: () => void
}

export default function TopBar({ project, onRefresh }: Props) {
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const remaining = project.budget - project.spent
  const pct = project.budget > 0 ? Math.round((project.spent / project.budget) * 100) : 0
  const budgetColor = remaining < 50 ? 'var(--phase-failed)' : remaining < 150 ? 'var(--phase-running)' : 'var(--accent)'

  const canRun = project.status === 'pending' || project.status === 'running'
  const canApprove = project.status === 'running' || (project.status === 'pending' && project.currentPhase === 'init')
  const canCancel = project.status !== 'completed' && project.status !== 'cancelled'

  async function handleRun() {
    setActionLoading('run')
    setActionMessage(null)
    try {
      const res = await runPhase(project.id)
      setActionMessage({ type: 'ok', text: res.message })
      onRefresh?.()
    } catch (err: any) {
      setActionMessage({ type: 'err', text: err.message })
    } finally {
      setActionLoading(null)
    }
  }

  async function handleApprove() {
    setActionLoading('approve')
    setActionMessage(null)
    try {
      const res = await approvePhase(project.id)
      setActionMessage({ type: 'ok', text: `Approved "${res.approvedPhase}" → next: "${res.nextPhase}"` })
      onRefresh?.()
    } catch (err: any) {
      setActionMessage({ type: 'err', text: err.message })
    } finally {
      setActionLoading(null)
    }
  }

  async function handleCancel() {
    if (!confirm(`Cancel project "${project.name}"?`)) return
    setActionLoading('cancel')
    setActionMessage(null)
    try {
      await cancelProject(project.id)
      setActionMessage({ type: 'ok', text: 'Project cancelled' })
      onRefresh?.()
    } catch (err: any) {
      setActionMessage({ type: 'err', text: err.message })
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ fontSize: 24 }}>{project.emoji}</div>
        <div>
          <div className="topbar-title">{project.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {project.provider} · {project.platform.join(', ')} · ID: {project.id.slice(0, 8)}…
          </div>
        </div>
      </div>

      <div className="topbar-right">
        {actionMessage && (
          <div
            className={`action-message ${actionMessage.type === 'ok' ? 'action-ok' : 'action-err'}`}
            onClick={() => setActionMessage(null)}
            title="Click to dismiss"
          >
            {actionMessage.text}
          </div>
        )}

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
            Budget: <span style={{ color: budgetColor, fontWeight: 700 }}>{remaining}</span> / {project.budget} credits ({pct}% spent)
          </div>
          <div className="budget-bar-bg" style={{ width: 160 }}>
            <div className="budget-bar-fill" style={{ width: `${pct}%`, background: budgetColor }} />
          </div>
        </div>

        <div className="topbar-actions">
          {canRun && (
            <button
              className="btn btn-primary"
              onClick={handleRun}
              disabled={actionLoading !== null}
            >
              {actionLoading === 'run' ? '⏳' : '▶'} Run Phase
            </button>
          )}
          {canApprove && (
            <button
              className="btn btn-ghost"
              onClick={handleApprove}
              disabled={actionLoading !== null}
            >
              {actionLoading === 'approve' ? '⏳' : '✓'} Approve
            </button>
          )}
          {canCancel && (
            <button
              className="btn btn-ghost btn-cancel"
              onClick={handleCancel}
              disabled={actionLoading !== null}
            >
              {actionLoading === 'cancel' ? '⏳' : '✕'} Cancel
            </button>
          )}
          <button className="btn btn-ghost" onClick={onRefresh} title="Refresh">
            🔄
          </button>
        </div>
      </div>
    </header>
  )
}
