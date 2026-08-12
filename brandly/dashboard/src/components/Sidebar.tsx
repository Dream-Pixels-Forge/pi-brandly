import type { Project } from '../types'
import { useNavigate } from 'react-router-dom'
import { statusBadge } from '../utils/statusBadge'

interface Props {
  projects: Project[]
  selectedProject: Project | null
  onSelectProject: (p: Project) => void
}

export default function Sidebar({ projects, selectedProject, onSelectProject }: Props) {
  const activeProjects = projects.filter(p => p.status === 'running' || p.status === 'pending')
  const doneProjects = projects.filter(p => p.status === 'completed' || p.status === 'cancelled' || p.status === 'failed')

  return (
    <aside className="sidebar">
      <div className="logo">
        <div className="logo-icon">🎬</div>
        <div>
          <div className="logo-text">Brandly</div>
          <div className="logo-sub">Director</div>
        </div>
      </div>

      <div className="nav-section-label">Navigation</div>
      <NavButton to="/" icon="◈" label="Overview" current="/" />
      <NavButton to="/projects" icon="▤" label="Projects" current="/projects" />
      <NavButton to="/validate" icon="◎" label="Validate" current="/validate" />

      {activeProjects.length > 0 && (
        <>
          <div className="nav-section-label" style={{ marginTop: 16 }}>Active ({activeProjects.length})</div>
          {activeProjects.map(p => (
            <ProjectNavButton
              key={p.id}
              project={p}
              isSelected={selectedProject?.id === p.id}
              onSelect={onSelectProject}
            />
          ))}
        </>
      )}

      {doneProjects.length > 0 && (
        <>
          <div className="nav-section-label" style={{ marginTop: 16 }}>Completed ({doneProjects.length})</div>
          {doneProjects.map(p => (
            <ProjectNavButton
              key={p.id}
              project={p}
              isSelected={selectedProject?.id === p.id}
              onSelect={onSelectProject}
            />
          ))}
        </>
      )}

      {projects.length === 0 && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '12px 8px' }}>
          No projects yet
        </div>
      )}
    </aside>
  )
}

function ProjectNavButton({ project, isSelected, onSelect }: {
  project: Project
  isSelected: boolean
  onSelect: (p: Project) => void
}) {
  return (
    <button
      className={`nav-item ${isSelected ? 'active' : ''}`}
      onClick={() => onSelect(project)}
      style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '10px 12px' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
        <span>{project.emoji}</span>
        <span style={{ flex: 1, fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {project.name}
        </span>
        {statusBadge(project.status)}
      </div>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', paddingLeft: 20 }}>
        {project.currentPhase} · {project.provider}
        {project.virality?.overallScore && <span> · {project.virality.overallScore}</span>}
      </div>
    </button>
  )
}

function NavButton({ to, icon, label, current }: { to: string; icon: string; label: string; current: string }) {
  const navigate = useNavigate()
  const active = current === to || (current === '/' && to === '/')
  return (
    <button
      className={`nav-item ${active ? 'active' : ''}`}
      onClick={() => navigate(to)}
    >
      <span className="nav-icon">{icon}</span>
      {label}
    </button>
  )
}
