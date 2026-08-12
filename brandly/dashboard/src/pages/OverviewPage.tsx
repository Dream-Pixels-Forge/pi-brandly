import { useState, useEffect } from 'react'
import PipelineBar from '../components/PipelineBar'
import ViralityMeter from '../components/ViralityMeter'
import { statusBadge } from '../utils/statusBadge'
import { getActivity } from '../api/client'
import type { Project, ActivityEntry } from '../types'

interface Props {
  project: Project
}

function timeAgo(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime()
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return `${sec}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const d = Math.floor(hr / 24)
  return `${d}d ago`
}

export default function OverviewPage({ project }: Props) {
  const [activity, setActivity] = useState<ActivityEntry[]>([])
  const [activityLoading, setActivityLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setActivityLoading(true)
    getActivity(project.id)
      .then((entries) => {
        if (!cancelled) {
          setActivity(entries)
          setActivityLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) setActivityLoading(false)
      })
    return () => { cancelled = true }
  }, [project.id])

  const completedPhases = project.phases.filter(p => p.status === 'completed').length
  const totalPhases = project.phases.length
  const pctDone = totalPhases > 0 ? Math.round((completedPhases / totalPhases) * 100) : 0
  const preview = project.videoPreview

  return (
    <>
      <div className="grid-3">
        <div className="stat-card">
          <div className="stat-label">Status</div>
          <div style={{ marginTop: 4 }}>{statusBadge(project.status)}</div>
          <div className="stat-sub">Phase {completedPhases}/{totalPhases} · {pctDone}% done</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Budget</div>
          <div className="stat-value stat-green">{project.budget - project.spent}</div>
          <div className="stat-sub">
            credits remaining of {project.budget}
            {project.spent > 0 && <span> · {Math.round((project.spent / project.budget) * 100)}% spent</span>}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Virality Score</div>
          <div className={`stat-value ${(project.virality?.overallScore ?? 0) >= 70 ? 'stat-green' : 'stat-amber'}`}>
            {project.virality?.overallScore ?? '—'}
          </div>
          <div className="stat-sub">
            {project.virality ? 'Higgsfield brain score' : 'Run brandly_validate to score'}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Production Pipeline</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Current: <strong style={{ color: 'var(--text-primary)' }}>{project.currentPhase}</strong>
          </span>
        </div>
        <PipelineBar phases={project.phases} currentPhase={project.currentPhase} />
      </div>

      <div className="grid-2">
        <div className={`card ${project.virality ? 'accent-border' : ''}`}>
          <div className="card-header">
            <span className="card-title">Virality Predictor</span>
            {project.virality && <span className="badge badge-green">Scored</span>}
          </div>
          {project.virality
            ? <ViralityMeter data={project.virality} />
            : (
              <div className="empty-virality">
                Run <code className="inline-code">brandly_validate</code> after rendering to see brain scores.
              </div>
            )
          }
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">Video Preview</span>
            {preview && <span className="badge badge-green">Assembled</span>}
          </div>
          <div className="preview-layout">
            <div className="preview-panel">
              {preview?.finalVideoPath ? (
                <div className="preview-placeholder">
                  <div className="icon">🎞</div>
                  <div className="preview-text">Video assembled<br />Click to open file</div>
                </div>
              ) : (
                <div className="preview-placeholder">
                  <div className="icon">🎞</div>
                  <div className="preview-text">
                    {project.status === 'running' ? 'Rendering…' : 'No preview yet'}
                  </div>
                </div>
              )}
            </div>
            <div className="preview-meta">
              <div className="preview-meta-title">Composition</div>
              {[
                ['Format', preview?.format || '9:16 Vertical (1080×1920)'],
                ['Duration', preview?.duration || '—'],
                ['Shots', preview?.shots ? `${preview.shots} clips` : (project.shotCount ? `${project.shotCount} shots` : '—')],
                ['FPS', preview?.fps ? `${preview.fps}fps` : '30fps'],
                ['Style', preview?.style || project.style || 'cinematic'],
                ['Provider', project.provider],
              ].map(([k, v]) => (
                <div key={k} className="preview-meta-row">
                  <span className="preview-meta-key">{k}</span>
                  <span className="preview-meta-val">{v}</span>
                </div>
              ))}
              {preview?.finalVideoPath && (
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 8, fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>
                  {preview.finalVideoPath.split(/[/\\]/).pop()}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Director's shots if available */}
      {project.production?.shots && project.production.shots.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Director's Shots</span>
            <span className="badge badge-gray">{project.production.shots.length} shots</span>
          </div>
          <div className="shots-list">
            {project.production.shots.map((shot) => (
              <div key={shot.shotId} className={`shot-row shot-${shot.status}`}>
                <div className="shot-index">#{shot.index}</div>
                <div className="shot-info">
                  <div className="shot-title">{shot.title || shot.shotId}</div>
                  <div className="shot-meta">
                    {shot.durationSec}s · {shot.aspectRatio}
                    {shot.creditsSpent > 0 && <span> · {shot.creditsSpent} credits</span>}
                  </div>
                </div>
                <div className="shot-status">
                  {shot.status === 'done' ? (
                    <span className="badge badge-green">Done</span>
                  ) : shot.status === 'generating' ? (
                    <span className="badge badge-amber">Generating</span>
                  ) : shot.status === 'failed' ? (
                    <span className="badge badge-red">Failed</span>
                  ) : (
                    <span className="badge badge-gray">Pending</span>
                  )}
                </div>
                {shot.clipPath && (
                  <div className="shot-clip" title={shot.clipPath}>
                    🎬
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Activity log */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Activity Log</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{activity.length} events</span>
        </div>
        {activityLoading ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: '12px 0' }}>Loading…</div>
        ) : activity.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: '12px 0' }}>No activity yet.</div>
        ) : (
          activity.slice(0, 15).map((entry, i) => (
            <div key={i} className="log-entry">
              <span className="log-icon">{entry.icon}</span>
              <div className="log-body">
                <div className="log-msg">{entry.msg}</div>
                <div className="log-time">{timeAgo(entry.timestamp)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  )
}
