// ─── Types ───────────────────────────────────────────────────────────────────

export interface ProjectSummary {
  id: string
  name: string
  description: string
  status: string
  currentPhase: string
  budget: number
  spent: number
  provider: string
  platform: string[]
  style: string
  shotCount: number
  createdAt: string
  updatedAt: string
}

export interface ProjectDetail extends ProjectSummary {
  phases: Record<string, { status: string; startedAt?: string; completedAt?: string; error?: string }>
  targetPlatforms: string[]
  production: {
    status: string
    totalShots: number
    shots: {
      shotId: string
      index: number
      title: string
      description: string
      status: string
      clipPath: string | null
      creditsSpent: number
      durationSec: number
      aspectRatio: string
    }[]
    assembly: {
      finalVideoPath: string | null
      style: string
      transition: string
      fps: number
      width: number
      height: number
      assembledAt: string | null
    } | null
    delivery: {
      deliveredAt: string | null
      viralityReport: string | null
      exportPath: string | null
    } | null
    consistency: any
  } | null
}

export interface ProjectProgress {
  projectId: string
  projectStatus: string
  currentPhase: string
  overallPercent: number
  completedPhases: number
  totalPhases: number
  phases: Record<string, string>
  timeInCurrentPhase: string | null
  estimatedRemaining: string | null
  status: string
}

export interface ActivityEntry {
  icon: string
  msg: string
  timestamp: string
  type: string
  phase?: string
  shotId?: string
}

export interface ViralityData {
  overallScore: number
  peakHookSecond: number
  sustain: number
  regions: { name: string; score: number; color: string }[]
}

export interface VideoPreview {
  finalVideoPath: string | null
  format: string
  duration: string | null
  fps: number
  shots: number
  style: string
  assembledAt: string | null
}

// ─── API Client ──────────────────────────────────────────────────────────────

const API_BASE = '/api'

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `HTTP ${res.status}`)
  }
  return res.json()
}

// ── Read endpoints ───────────────────────────────────────────────────────────

export async function listProjects(): Promise<ProjectSummary[]> {
  const res = await fetch(`${API_BASE}/projects`)
  return handleJson(res)
}

export async function getProject(id: string): Promise<ProjectDetail> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}`)
  return handleJson(res)
}

export async function getProgress(id: string): Promise<ProjectProgress> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/progress`)
  return handleJson(res)
}

export async function getActivity(id: string): Promise<ActivityEntry[]> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/activity`)
  return handleJson(res)
}

export async function getVirality(id: string): Promise<ViralityData | null> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/virality`)
  if (res.status === 404) return null
  return handleJson(res)
}

export async function getVideoPreview(id: string): Promise<VideoPreview | null> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/preview`)
  if (res.status === 404) return null
  return handleJson(res)
}

// ── Action endpoints ─────────────────────────────────────────────────────────

export async function runPhase(id: string): Promise<{ ok: boolean; phase: string; message: string }> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  })
  return handleJson(res)
}

export async function approvePhase(id: string): Promise<{ ok: boolean; approvedPhase: string; nextPhase: string; status: string }> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  })
  return handleJson(res)
}

export async function cancelProject(id: string): Promise<{ ok: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  })
  return handleJson(res)
}

export async function createProject(data: {
  name: string
  productName?: string
  description?: string
  idea?: string
  style?: string
  budget?: number
  shotCount?: number
  targetPlatforms?: string[]
}): Promise<ProjectSummary> {
  const res = await fetch(`${API_BASE}/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  return handleJson(res)
}
