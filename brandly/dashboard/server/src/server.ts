import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// Workspace root detection: find the directory containing .pi/brandly/projects/
// When running from project root (brandly/), go up one level to find it.
function findWorkspaceRoot(): string {
  const candidates = [
    process.cwd(),
    join(process.cwd(), '..'),
  ];
  for (const dir of candidates) {
    if (existsSync(join(dir, '.pi', 'brandly', 'projects'))) {
      return dir;
    }
  }
  // Fallback: assume workspace root is parent of brandly/
  return join(process.cwd(), '..');
}
const WORKSPACE_ROOT = findWorkspaceRoot();
const PROJECTS_DIR = join(WORKSPACE_ROOT, ".pi", "brandly", "projects");
const DIST_DIR = join(__dirname, "..", "..", "dist");

// ─── Project file helpers ────────────────────────────────────────────────────

function readProject(id: string): any | null {
  const filePath = join(PROJECTS_DIR, id, "project.json");
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function readProduction(id: string): any | null {
  const filePath = join(PROJECTS_DIR, id, "production.json");
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function listProjectDirs(): string[] {
  if (!existsSync(PROJECTS_DIR)) return [];
  return readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
}

// ─── Mapping helpers ─────────────────────────────────────────────────────────

function mapProjectToSummary(raw: any, id: string) {
  const production = readProduction(id);
  const spent = raw.spent ?? computeSpent(raw, production);
  return {
    id,
    name: raw.name || raw.productName || "Untitled Project",
    description: raw.description || "",
    status: raw.status || "pending",
    currentPhase: raw.currentPhase || "init",
    budget: raw.budget || 0,
    spent,
    provider: raw.provider || production?.style || "Brandly",
    platform: raw.targetPlatforms || [],
    style: raw.style || "cinematic",
    shotCount: raw.shotCount || production?.totalShots || 0,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
  };
}

function computeSpent(project: any, production: any): number {
  if (project.spent && project.spent > 0) return project.spent;
  if (!production?.shots) return 0;
  return production.shots.reduce(
    (sum: number, s: any) => sum + (s.creditsSpent || 0),
    0
  );
}

function mapProjectToDetail(raw: any, id: string) {
  const summary = mapProjectToSummary(raw, id);
  const production = readProduction(id);
  return {
    ...summary,
    phases: raw.phases || {},
    targetPlatforms: raw.targetPlatforms || [],
    production: production
      ? {
          status: production.status,
          totalShots: production.totalShots,
          shots: (production.shots || []).map((s: any) => ({
            shotId: s.shotId,
            index: s.index,
            title: s.title,
            description: s.description,
            status: s.status,
            clipPath: s.clipPath || null,
            creditsSpent: s.creditsSpent || 0,
            durationSec: s.durationSec,
            aspectRatio: s.aspectRatio,
          })),
          assembly: production.assembly || null,
          delivery: production.delivery || null,
          consistency: production.consistency || null,
        }
      : null,
  };
}

function computeProgress(raw: any, id: string) {
  const phases = (raw.phases as Record<string, any>) || {};
  const phaseOrder = [
    "init", "trends", "concept", "script", "asset",
    "audio", "re_edit", "validate", "publish", "done",
  ];
  const totalPhases = phaseOrder.length;
  const completedPhases = phaseOrder.filter(
    (p) => phases[p]?.status === "completed"
  ).length;
  const overallPercent = Math.round((completedPhases / totalPhases) * 100);
  const currentPhase = raw.currentPhase || "init";

  const phaseStatuses: Record<string, string> = {};
  for (const p of phaseOrder) {
    phaseStatuses[p] = phases[p]?.status || "pending";
  }

  let timeInCurrentPhase: string | null = null;
  const currentPhaseData = phases[currentPhase];
  if (currentPhaseData?.startedAt) {
    const elapsed = Date.now() - new Date(currentPhaseData.startedAt).getTime();
    const minutes = Math.floor(elapsed / 60000);
    const seconds = Math.floor((elapsed % 60000) / 1000);
    timeInCurrentPhase = `${minutes}m ${seconds}s`;
  }

  const remaining = phaseOrder.filter(
    (p) => !phases[p] || phases[p].status === "pending"
  ).length;

  let estimatedRemaining: string | null = null;
  if (completedPhases > 0 && remaining > 0) {
    const completed = phaseOrder.filter(
      (p) =>
        phases[p]?.status === "completed" &&
        phases[p]?.startedAt &&
        phases[p]?.completedAt
    );
    if (completed.length > 0) {
      const totalTime = completed.reduce((sum, p) => {
        const start = new Date(phases[p].startedAt).getTime();
        const end = new Date(phases[p].completedAt).getTime();
        return sum + (end - start);
      }, 0);
      const avgPhaseTime = totalTime / completed.length;
      const estMs = avgPhaseTime * remaining;
      const estMin = Math.floor(estMs / 60000);
      const estSec = Math.floor((estMs % 60000) / 1000);
      estimatedRemaining = `~${estMin}m ${estSec}s`;
    }
  }

  let statusText = "Running";
  if (raw.status === "cancelled") statusText = "Project cancelled";
  else if (raw.status === "paused") statusText = "Project paused";
  else if (raw.status === "completed") statusText = "All phases complete";
  else
    statusText = `Phase ${completedPhases}/${totalPhases} (${overallPercent}%)`;

  return {
    projectId: id,
    projectStatus: raw.status,
    currentPhase,
    overallPercent,
    completedPhases,
    totalPhases,
    phases: phaseStatuses,
    timeInCurrentPhase,
    estimatedRemaining,
    status: statusText,
  };
}

// ─── Activity log from real data ─────────────────────────────────────────────

function buildActivityLog(raw: any, production: any | null): any[] {
  const entries: any[] = [];
  const phases = raw.phases || {};

  // Phase events from project.json
  const phaseOrder = [
    "init", "trends", "concept", "script", "asset",
    "audio", "re_edit", "validate", "publish",
  ];
  const phaseLabels: Record<string, string> = {
    init: "Project created",
    trends: "Trends research",
    concept: "Concept development",
    script: "Script writing",
    asset: "Asset generation",
    audio: "Audio production",
    re_edit: "Re-editing",
    validate: "Virality validation",
    publish: "Publishing",
  };
  const phaseIcons: Record<string, string> = {
    init: "🎬", trends: "📈", concept: "💡", script: "📝",
    asset: "🎥", audio: "🎵", re_edit: "✂️", validate: "✅", publish: "🚀",
  };

  for (const phase of phaseOrder) {
    const data = phases[phase];
    if (!data) continue;
    if (data.status === "completed" && data.completedAt) {
      entries.push({
        icon: phaseIcons[phase] || "•",
        msg: `${phaseLabels[phase] || phase} completed.`,
        timestamp: data.completedAt,
        type: "phase_completed",
        phase,
      });
    } else if (data.status === "running" && data.startedAt) {
      entries.push({
        icon: "🔄",
        msg: `${phaseLabels[phase] || phase} in progress…`,
        timestamp: data.startedAt,
        type: "phase_running",
        phase,
      });
    } else if (data.status === "failed" && data.error) {
      entries.push({
        icon: "❌",
        msg: `${phaseLabels[phase] || phase} failed: ${data.error}`,
        timestamp: data.completedAt || data.startedAt || raw.updatedAt,
        type: "phase_failed",
        phase,
      });
    }
  }

  // Director shots from production.json
  if (production?.shots) {
    for (const shot of production.shots) {
      if (shot.status === "done" && shot.updatedAt) {
        entries.push({
          icon: "🎞",
          msg: `Shot ${shot.index} rendered — ${shot.title || shot.shotId}`,
          timestamp: shot.updatedAt,
          type: "shot_done",
          shotId: shot.shotId,
        });
      }
    }
    if (production.assembly?.assembledAt) {
      entries.push({
        icon: "🎬",
        msg: `Director's cut assembled — ${production.totalShots} shots`,
        timestamp: production.assembly.assembledAt,
        type: "assembly_done",
      });
    }
    if (production.delivery?.deliveredAt) {
      entries.push({
        icon: "📦",
        msg: "Project delivered",
        timestamp: production.delivery.deliveredAt,
        type: "delivered",
      });
    }
  }

  // Project creation
  entries.push({
    icon: "✨",
    msg: `Project created — ${raw.name || raw.productName || "Untitled"}`,
    timestamp: raw.createdAt,
    type: "created",
  });

  // Sort newest first
  entries.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return entries;
}

// ─── Virality data from real project ─────────────────────────────────────────

function buildVirality(raw: any, production: any | null) {
  // Check for postGenViralityScore in project
  if (raw.postGenViralityScore != null) {
    return {
      overallScore: raw.postGenViralityScore,
      peakHookSecond: 1,
      sustain: Math.min(100, raw.postGenViralityScore + 10),
      regions: [
        { name: "Visual Cortex", score: Math.min(100, raw.postGenViralityScore + 5), color: "#10b981" },
        { name: "Auditory", score: Math.max(0, raw.postGenViralityScore - 10), color: "#6366f1" },
        { name: "Language", score: Math.max(0, raw.postGenViralityScore - 25), color: "#f59e0b" },
        { name: "Attention", score: Math.min(100, raw.postGenViralityScore + 2), color: "#3b82f6" },
        { name: "Default Mode", score: Math.max(0, 50 - raw.postGenViralityScore), color: "#ef4444" },
      ],
    };
  }

  // If delivery exists with a virality report, parse it
  if (production?.delivery?.viralityReport) {
    const scoreMatch = production.delivery.viralityReport.match(/(\d+)/);
    if (scoreMatch) {
      const score = parseInt(scoreMatch[1], 10);
      return {
        overallScore: score,
        peakHookSecond: 1,
        sustain: Math.min(100, score + 10),
        regions: [
          { name: "Visual Cortex", score: Math.min(100, score + 5), color: "#10b981" },
          { name: "Auditory", score: Math.max(0, score - 10), color: "#6366f1" },
          { name: "Language", score: Math.max(0, score - 25), color: "#f59e0b" },
          { name: "Attention", score: Math.min(100, score + 2), color: "#3b82f6" },
          { name: "Default Mode", score: Math.max(0, 50 - score), color: "#ef4444" },
        ],
      };
    }
  }

  return null;
}

// ─── Video preview from assembly ─────────────────────────────────────────────

function buildVideoPreview(raw: any, production: any | null) {
  if (!production?.assembly) return null;
  const assembly = production.assembly;
  return {
    finalVideoPath: assembly.finalVideoPath || null,
    format: `${assembly.width || 1080}x${assembly.height || 1920}`,
    duration: production.shots
      ? `${production.shots.reduce((s: number, sh: any) => s + (sh.durationSec || 3), 0)}s`
      : null,
    fps: assembly.fps || 30,
    shots: assembly.order?.length || production.totalShots || 0,
    style: assembly.style || production.style || "cinematic",
    assembledAt: assembly.assembledAt || null,
  };
}

// ─── Body parser for POST ────────────────────────────────────────────────────

async function parseBody(request: Request): Promise<any> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      return await request.json();
    } catch {
      return {};
    }
  }
  return {};
}

// ─── HTTP Server ─────────────────────────────────────────────────────────────

export default {
  port: 5175,
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method;

    // CORS headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // ── Health ────────────────────────────────────────────────────────────
    if (url.pathname === "/api/health") {
      return Response.json({ status: "ok", projectsDir: PROJECTS_DIR }, { headers: corsHeaders });
    }

    // ── List projects ─────────────────────────────────────────────────────
    if (url.pathname === "/api/projects" && method === "GET") {
      const ids = listProjectDirs();
      const projects = ids
        .map((id) => {
          const raw = readProject(id);
          if (!raw) return null;
          return mapProjectToSummary(raw, id);
        })
        .filter(Boolean);
      return Response.json(projects, { headers: corsHeaders });
    }

    // ── Get project detail ────────────────────────────────────────────────
    const projectMatch = url.pathname.match(/^\/api\/projects\/([^\/]+)$/);
    if (projectMatch && method === "GET") {
      const id = decodeURIComponent(projectMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      return Response.json(mapProjectToDetail(raw, id), { headers: corsHeaders });
    }

    // ── Get progress ──────────────────────────────────────────────────────
    const progressMatch = url.pathname.match(
      /^\/api\/projects\/([^\/]+)\/progress$/
    );
    if (progressMatch && method === "GET") {
      const id = decodeURIComponent(progressMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      return Response.json(computeProgress(raw, id), { headers: corsHeaders });
    }

    // ── Activity log ──────────────────────────────────────────────────────
    const activityMatch = url.pathname.match(
      /^\/api\/projects\/([^\/]+)\/activity$/
    );
    if (activityMatch && method === "GET") {
      const id = decodeURIComponent(activityMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      const production = readProduction(id);
      return Response.json(buildActivityLog(raw, production), { headers: corsHeaders });
    }

    // ── Virality data ─────────────────────────────────────────────────────
    const viralityMatch = url.pathname.match(
      /^\/api\/projects\/([^\/]+)\/virality$/
    );
    if (viralityMatch && method === "GET") {
      const id = decodeURIComponent(viralityMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      const production = readProduction(id);
      return Response.json(buildVirality(raw, production), { headers: corsHeaders });
    }

    // ── Video preview ─────────────────────────────────────────────────────
    const previewMatch = url.pathname.match(
      /^\/api\/projects\/([^\/]+)\/preview$/
    );
    if (previewMatch && method === "GET") {
      const id = decodeURIComponent(previewMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      const production = readProduction(id);
      return Response.json(buildVideoPreview(raw, production), { headers: corsHeaders });
    }

    // ── Action: run phase ─────────────────────────────────────────────────
    const runMatch = url.pathname.match(
      /^\/api\/projects\/([^\/]+)\/run$/
    );
    if (runMatch && method === "POST") {
      const id = decodeURIComponent(runMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      // Mark current phase as running
      const phase = raw.currentPhase || "init";
      if (!raw.phases) raw.phases = {};
      if (!raw.phases[phase]) raw.phases[phase] = {};
      raw.phases[phase].status = "running";
      raw.phases[phase].startedAt = new Date().toISOString();
      raw.status = "running";
      raw.updatedAt = new Date().toISOString();

      const filePath = join(PROJECTS_DIR, id, "project.json");
      const { writeFileSync } = await import("node:fs");
      writeFileSync(filePath, JSON.stringify(raw, null, 2), "utf-8");

      return Response.json(
        { ok: true, phase, message: `Phase "${phase}" marked as running` },
        { headers: corsHeaders }
      );
    }

    // ── Action: approve phase ─────────────────────────────────────────────
    const approveMatch = url.pathname.match(
      /^\/api\/projects\/([^\/]+)\/approve$/
    );
    if (approveMatch && method === "POST") {
      const id = decodeURIComponent(approveMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      const phaseOrder = [
        "init", "trends", "concept", "script", "asset",
        "audio", "re_edit", "validate", "publish", "done",
      ];
      const currentPhase = raw.currentPhase || "init";
      const idx = phaseOrder.indexOf(currentPhase);

      // Mark current as completed
      if (!raw.phases) raw.phases = {};
      if (!raw.phases[currentPhase]) raw.phases[currentPhase] = {};
      raw.phases[currentPhase].status = "completed";
      raw.phases[currentPhase].completedAt = new Date().toISOString();

      // Advance to next phase
      if (idx < phaseOrder.length - 1) {
        raw.currentPhase = phaseOrder[idx + 1];
      } else {
        raw.status = "completed";
      }
      raw.updatedAt = new Date().toISOString();

      const filePath = join(PROJECTS_DIR, id, "project.json");
      const { writeFileSync } = await import("node:fs");
      writeFileSync(filePath, JSON.stringify(raw, null, 2), "utf-8");

      return Response.json(
        {
          ok: true,
          approvedPhase: currentPhase,
          nextPhase: raw.currentPhase,
          status: raw.status,
        },
        { headers: corsHeaders }
      );
    }

    // ── Action: cancel project ────────────────────────────────────────────
    const cancelMatch = url.pathname.match(
      /^\/api\/projects\/([^\/]+)\/cancel$/
    );
    if (cancelMatch && method === "POST") {
      const id = decodeURIComponent(cancelMatch[1]);
      const raw = readProject(id);
      if (!raw) {
        return Response.json(
          { error: `Project not found: ${id}` },
          { status: 404, headers: corsHeaders }
        );
      }
      raw.status = "cancelled";
      raw.updatedAt = new Date().toISOString();

      const filePath = join(PROJECTS_DIR, id, "project.json");
      const { writeFileSync } = await import("node:fs");
      writeFileSync(filePath, JSON.stringify(raw, null, 2), "utf-8");

      return Response.json(
        { ok: true, message: "Project cancelled" },
        { headers: corsHeaders }
      );
    }

    // ── Action: create project ────────────────────────────────────────────
    if (url.pathname === "/api/projects" && method === "POST") {
      const body = await parseBody(request);
      const { randomUUID } = await import("node:crypto");
      const { writeFileSync, mkdirSync } = await import("node:fs");

      const id = randomUUID();
      const project = {
        id,
        name: body.name || body.productName || "Untitled Project",
        description: body.description || body.idea || "",
        productName: body.productName || body.name || "Untitled",
        status: "pending",
        style: body.style || "cinematic",
        shotCount: body.shotCount || 5,
        budget: body.budget || 500,
        spent: 0,
        currentPhase: "init",
        phases: { init: { status: "pending" } },
        hooks: [],
        settings: [],
        targetPlatforms: body.targetPlatforms || body.platform || ["tiktok", "instagram"],
        idea: body.idea || "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const projectDir = join(PROJECTS_DIR, id);
      mkdirSync(projectDir, { recursive: true });
      writeFileSync(join(projectDir, "project.json"), JSON.stringify(project, null, 2), "utf-8");

      return Response.json(mapProjectToSummary(project, id), {
        status: 201,
        headers: corsHeaders,
      });
    }

    // ── Favicon ───────────────────────────────────────────────────────────
    if (url.pathname === "/favicon.ico") {
      return new Response(null, { status: 204 });
    }

    // ── Static files (SPA fallback) ───────────────────────────────────────
    if (existsSync(DIST_DIR)) {
      const filePath = join(
        DIST_DIR,
        url.pathname === "/" ? "index.html" : url.pathname
      );
      if (existsSync(filePath)) {
        const ext = url.pathname.split(".").pop() || "";
        const contentType: Record<string, string> = {
          html: "text/html",
          js: "application/javascript",
          css: "text/css",
          svg: "image/svg+xml",
          png: "image/png",
          json: "application/json",
          mp4: "video/mp4",
        };
        const file = readFileSync(filePath);
        return new Response(file, {
          headers: {
            "Content-Type": contentType[ext] || "application/octet-stream",
          },
        });
      }
      // SPA fallback: serve index.html for client-side routing
      const indexPath = join(DIST_DIR, "index.html");
      if (existsSync(indexPath)) {
        const file = readFileSync(indexPath);
        return new Response(file, {
          headers: { "Content-Type": "text/html" },
        });
      }
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  },
};
