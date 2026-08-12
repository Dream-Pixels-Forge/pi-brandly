import { useState } from 'react'
import { createProject } from '../api/client'
import { statusBadge } from '../utils/statusBadge'
import type { Project } from '../types'

interface Props {
  projects: Project[]
  selected: Project | null
  onSelect: (p: Project) => void
  onRefresh?: () => void
}

export default function ProjectsPage({ projects, selected, onSelect, onRefresh }: Props) {
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    name: '',
    productName: '',
    description: '',
    style: 'cinematic' as string,
    budget: 500,
    shotCount: 5,
    platforms: ['tiktok', 'instagram'],
  })

  async function handleCreate() {
    if (!form.name.trim() && !form.productName.trim()) return
    setCreating(true)
    try {
      const project = await createProject({
        name: form.name || form.productName,
        productName: form.productName || form.name,
        description: form.description,
        style: form.style,
        budget: form.budget,
        shotCount: form.shotCount,
        targetPlatforms: form.platforms,
      })
      setShowCreate(false)
      setForm({ name: '', productName: '', description: '', style: 'cinematic', budget: 500, shotCount: 5, platforms: ['tiktok', 'instagram'] })
      onRefresh?.()
      // Select the new project
      onSelect({
        ...project,
        product: project.name,
        emoji: '📁',
        phases: [],
        platform: project.platform,
      } as Project)
    } catch (err: any) {
      alert(`Failed to create project: ${err.message}`)
    } finally {
      setCreating(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">All Projects ({projects.length})</div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          ＋ New Project
        </button>
      </div>

      {/* Create project modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">New Project</div>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Project Name *</label>
                <input
                  className="form-input"
                  placeholder="e.g. Glow Energy Drink"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label className="form-label">Product Name</label>
                <input
                  className="form-input"
                  placeholder="e.g. Glow Energy"
                  value={form.productName}
                  onChange={(e) => setForm({ ...form, productName: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description / Idea</label>
                <textarea
                  className="form-input form-textarea"
                  placeholder="Describe the product and video concept…"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Style</label>
                  <select
                    className="form-input"
                    value={form.style}
                    onChange={(e) => setForm({ ...form, style: e.target.value })}
                  >
                    <option value="cinematic">Cinematic</option>
                    <option value="ugc">UGC</option>
                    <option value="montage">Montage</option>
                    <option value="multi_shot">Multi-Shot</option>
                    <option value="continuous">Continuous</option>
                    <option value="unboxing">Unboxing</option>
                    <option value="lifestyle">Lifestyle</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Budget (credits)</label>
                  <input
                    className="form-input"
                    type="number"
                    min={50}
                    max={5000}
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: parseInt(e.target.value) || 500 })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Shots</label>
                  <input
                    className="form-input"
                    type="number"
                    min={3}
                    max={10}
                    value={form.shotCount}
                    onChange={(e) => setForm({ ...form, shotCount: parseInt(e.target.value) || 5 })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Platforms</label>
                <div className="checkbox-group">
                  {['tiktok', 'instagram', 'youtube'].map(p => (
                    <label key={p} className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={form.platforms.includes(p)}
                        onChange={(e) => {
                          setForm({
                            ...form,
                            platforms: e.target.checked
                              ? [...form.platforms, p]
                              : form.platforms.filter(x => x !== p),
                          })
                        }}
                      />
                      <span>{p}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleCreate}
                disabled={creating || (!form.name.trim() && !form.productName.trim())}
              >
                {creating ? '⏳ Creating…' : '🎬 Create Project'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="projects-list">
        {projects.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0', fontSize: 13 }}>
            No projects yet. Click "New Project" to start.
          </div>
        ) : (
          projects.map(p => (
            <button
              key={p.id}
              className={`project-item ${selected?.id === p.id ? 'selected' : ''}`}
              onClick={() => onSelect(p)}
            >
              <div className="project-thumb">{p.emoji}</div>
              <div className="project-info">
                <div className="project-name">{p.name}</div>
                <div className="project-meta">
                  {p.provider} · {p.currentPhase}
                  {p.description && <span> · {p.description.slice(0, 40)}{p.description.length > 40 ? '…' : ''}</span>}
                </div>
              </div>
              <div className="project-right">
                {statusBadge(p.status)}
                <div className="project-budget-row">
                  <div className="budget-bar-bg">
                    <div className="budget-bar-fill" style={{ width: `${p.budget > 0 ? Math.round((p.spent / p.budget) * 100) : 0}%` }} />
                  </div>
                  <span className="project-score">{p.virality?.overallScore ?? '—'}</span>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </>
  )
}
