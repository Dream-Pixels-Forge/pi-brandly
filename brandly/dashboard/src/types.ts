export type PhaseStatus = 'pending' | 'running' | 'completed' | 'failed'

export interface Phase {
  name: string
  label: string
  icon: string
  status: PhaseStatus
}

export interface BrainRegion {
  name: string
  score: number
  color: string
}

export interface ViralityData {
  overallScore: number
  peakHookSecond: number
  sustain: number
  regions: BrainRegion[]
}

export interface ActivityEntry {
  icon: string
  msg: string
  timestamp: string
  type: string
  phase?: string
  shotId?: string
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

export interface Project {
  id: string
  name: string
  product: string
  emoji: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  currentPhase: string
  budget: number
  spent: number
  phases: Phase[]
  virality?: ViralityData
  provider: string
  platform: string[]
  createdAt: string
  // Extended fields from real data
  description?: string
  style?: string
  shotCount?: number
  production?: {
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
  activity?: ActivityEntry[]
  videoPreview?: VideoPreview | null
}
