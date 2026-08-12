import { useState, useEffect, useCallback, useRef } from 'react'
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import OverviewPage from './pages/OverviewPage'
import ProjectsPage from './pages/ProjectsPage'
import ValidatePage from './pages/ValidatePage'
import ErrorBoundary from './components/ErrorBoundary'
import LoadingSpinner from './components/LoadingSpinner'
import {
  listProjects,
  getProject,
  getProgress,
  getVirality,
  getVideoPreview,
} from './api/client'
import type { Project } from './types'

const POLL_INTERVAL = 5000 // 5 seconds

export default function App() {
  return (
    <BrowserRouter>
      <AppInner />
    </BrowserRouter>
  )
}

function AppInner() {
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const selectedIdRef = useRef<string | null>(null)

  // Keep ref in sync
  useEffect(() => {
    selectedIdRef.current = selectedProject?.id ?? null
  }, [selectedProject])

  const fetchProjects = useCallback(async (isPoll = false) => {
    try {
      const summaries = await listProjects()
      const detailed = await Promise.all(
        summaries.map(async (s) => {
          try {
            const [detail, progress, virality, videoPreview] = await Promise.all([
              getProject(s.id),
              getProgress(s.id),
              getVirality(s.id),
              getVideoPreview(s.id),
            ])
            return mapApiToProject(detail, progress, virality, videoPreview)
          } catch {
            return mapSummaryToProject(s)
          }
        })
      )

      setProjects(detailed)

      // Update selected project with fresh data
      if (selectedIdRef.current) {
        const fresh = detailed.find(p => p.id === selectedIdRef.current)
        if (fresh) setSelectedProject(fresh)
      } else if (detailed.length > 0 && !isPoll) {
        setSelectedProject(detailed[0])
      }

      if (!isPoll) setLoading(false)
    } catch (err: any) {
      if (!isPoll) {
        setError(err.message)
        setLoading(false)
      }
    }
  }, [])

  // Initial load
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchProjects(false).then(() => {
      if (cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [fetchProjects])

  // Polling for live updates
  useEffect(() => {
    pollRef.current = setInterval(() => {
      fetchProjects(true)
    }, POLL_INTERVAL)
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [fetchProjects])

  const handleSelectProject = (project: Project) => {
    setSelectedProject(project)
    navigate('/')
  }

  const handleRefresh = useCallback(() => {
    fetchProjects(true)
  }, [fetchProjects])

  if (error) {
    return (
      <div className="app">
        <div className="mesh-bg" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--phase-failed)', padding: 28 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Failed to load dashboard</div>
            <div style={{ color: 'var(--text-secondary)' }}>{error}</div>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => { setError(null); setLoading(true); fetchProjects(false) }}>
              Retry
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <div className="mesh-bg" />
      <Sidebar
        projects={projects}
        selectedProject={selectedProject}
        onSelectProject={handleSelectProject}
      />
      <div className="main">
        {selectedProject && (
          <TopBar project={selectedProject} onRefresh={handleRefresh} />
        )}
        <div className="content fade-in">
          <ErrorBoundary>
            {loading ? (
              <LoadingSpinner />
            ) : selectedProject ? (
              <Routes>
                <Route path="/" element={<OverviewPage project={selectedProject} />} />
                <Route path="/projects" element={<ProjectsPage projects={projects} selected={selectedProject} onSelect={handleSelectProject} onRefresh={handleRefresh} />} />
                <Route path="/validate" element={<ValidatePage project={selectedProject} />} />
              </Routes>
            ) : (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>
                <div style={{ fontSize: 40, marginBottom: 16 }}>🎬</div>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No projects yet</div>
                <div style={{ fontSize: 13 }}>Create your first project to get started.</div>
              </div>
            )}
          </ErrorBoundary>
        </div>
      </div>
    </div>
  )
}

// ─── Mapping helpers ─────────────────────────────────────────────────────────

function mapApiToProject(detail: any, progress: any, virality: any, videoPreview: any): Project {
  const phaseNames = ['init', 'trends', 'concept', 'script', 'asset', 'audio', 're_edit', 'validate', 'publish', 'done']
  const phases = phaseNames.map(name => ({
    name,
    label: name,
    icon: phaseIcon(name),
    status: (detail.phases?.[name]?.status || progress.phases?.[name] || 'pending') as any,
  }))

  const currentPhase = detail.currentPhase || progress.currentPhase || 'init'
  const status = detail.status || progress.projectStatus || 'pending'

  return {
    id: detail.projectId || detail.id,
    name: detail.name || 'Untitled Project',
    product: detail.name || detail.productName || 'Untitled Project',
    emoji: projectEmoji(status),
    status: status as any,
    currentPhase,
    budget: detail.budget || 0,
    spent: detail.spent || 0,
    phases,
    virality: virality || undefined,
    provider: detail.provider || 'Brandly',
    platform: detail.platform || detail.targetPlatforms || [],
    createdAt: detail.createdAt || new Date().toISOString(),
    description: detail.description,
    style: detail.style,
    shotCount: detail.shotCount,
    production: detail.production || null,
    videoPreview: videoPreview || null,
  }
}

function mapSummaryToProject(s: any): Project {
  return {
    id: s.id,
    name: s.name,
    product: s.name,
    emoji: projectEmoji(s.status),
    status: s.status as any,
    currentPhase: s.currentPhase,
    budget: s.budget,
    spent: s.spent,
    phases: [],
    provider: s.provider || 'Brandly',
    platform: s.platform || [],
    createdAt: s.createdAt,
    description: s.description,
    style: s.style,
    shotCount: s.shotCount,
  }
}

function phaseIcon(name: string): string {
  const map: Record<string, string> = {
    init: '🎬', trends: '📈', concept: '💡', script: '📝',
    asset: '🎥', audio: '🎵', re_edit: '✂️', validate: '✅', publish: '🚀', done: '🏁',
  }
  return map[name] || '•'
}

function projectEmoji(status: string): string {
  if (status === 'running') return '⚡'
  if (status === 'completed') return '✨'
  if (status === 'failed') return '❌'
  if (status === 'cancelled') return '🚫'
  return '📁'
}
