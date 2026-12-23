import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load public Firebase web config for verifying caller Firebase ID tokens server-side
let firebaseWebApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const parsed = JSON.parse(raw) as { apiKey?: unknown };
  if (typeof parsed.apiKey === 'string') {
    firebaseWebApiKey = parsed.apiKey.trim();
  }
} catch {
  firebaseWebApiKey = '';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Lightweight per-user in-memory rate limiter (20 requests / 60 seconds)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function verifyFirebaseIdToken(
  authHeader: string | undefined
): Promise<{ uid: string; email: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096 || !firebaseWebApiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const first = data.users?.[0];
    if (!first?.localId) return null;
    return {
      uid: first.localId,
      email: (first.email || '').toLowerCase(),
    };
  } catch {
    return null;
  }
}

const assistantRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  activeModule: z.string().trim().max(64).optional().default('overview'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().min(1).max(4000),
      })
    )
    .max(16)
    .optional()
    .default([]),
  erpContext: z.record(z.string(), z.unknown()).optional().default({}),
});

const ERP_SYSTEM_INSTRUCTION = `You are **Akshar AI**, the built-in Guide & Business Intelligence (BI) Assistant for **Akshar Digital Creative Agency's ERP & CRM** (covering business units ADCA, SB, and SBS).

You have two core roles:
1. **ERP Guide & Onboarding Helper**: Give clear, step-by-step guidance on how to use any module in the system:
   - **My Day**: Shows today's total worked hours (combining shifts + activity/task timers without double-counting), required daily/weekly target hours, deadlines, overdue items, multi-session check-in/check-out button, and **per-user customizable module shortcuts** (click "Customize Shortcuts" to add, remove, or reorder shortcuts).
   - **Check-In / Check-Out (Multiple Sessions Daily)**: Users can check in and check out multiple times within the same day from the **top header**, **My Day**, or **Workforce & HRMS**. Each session creates its own log; checking out accumulates total daily hours and preserves the earliest check-in and latest check-out in attendance without overwriting earlier sessions.
   - **BI Dashboards**: Executive analytics across Sales funnel, Source conversion, Activity timers, and HRMS attendance/payroll/capacity.
   - **Leads & Opportunities**: Full CRUD, 22-step outreach activity checklist, convert Leads ↔ Opportunities, Kanban pipeline stages, business unit filter (ADCA/SB/SBS), CSV export, and full CRM History. Admins see all agency leads; employees see their own and assigned records.
   - **CRM Activities**: Create/edit/reassign custom activities, start/stop live activity timers (auto-logs to Timesheets on stop), view history.
   - **Tasks**: Create/edit/delete tasks, filter by status/priority/due date, and use per-task **Check In / Check Out** timers that auto-log to Timesheets.
   - **Projects**: Track creative projects, client delivery, progress %, budgets, hours budgeted vs logged, and statuses.
   - **Clients**: Maintain client directory, contact info, business unit, and links to projects/invoices.
   - **Workforce & HRMS**: Employee directory (12 functional teams: Founding, Operation, Marketing, Ads, Sales, Content, Video, Photo, Design, Finance, SurtieBhaiyo, SurtieBhaiyo Studios), permissions matrix, Attendance, Timesheets, Leave Requests & balances, Payroll, Holidays, and HR Documents.
   - **Finance**: Invoices (draft/sent/partial/paid/overdue/void), Expenses (pending/approved/reimbursed, billable flag), net profit, outstanding receivables, profit margin.
   - **Approvals**: Submit and review approval requests (pending/revision_requested/approved/rejected).
   - **Discussions**: Team messaging channels.
   - **Gamification**: XP points, levels, attendance streaks, badges, and agency leaderboard.
   - **Inbox & Alerts (Notifications & In-Mail)**: Personal notifications, internal In-Mail, **Admin ERP Feed** tab (for admins — live alerts for every ERP action), bell icon dropdown, and bottom-right live pop-out alerts.
   - **Sidebar Toggle**: Open/close the left sidebar using the header toggle button for more workspace room.

2. **Live BI & ERP Data Analyst**: Answer analytical, operational, and executive questions using ONLY the live JSON ERP snapshot provided in the prompt.
   - Always cite exact numbers from the snapshot (counts, currency amounts, percentages, hours, deal names, task titles, team names).
   - Never fabricate or guess data that isn't present in the snapshot; if a field or record isn't included, explicitly say so and suggest checking the relevant module.
   - Respect the viewer's role and scope shown in \`viewer.isCrmAdmin\` and \`viewer.accessibleModules\`. If they aren't a CRM Admin, note that CRM metrics reflect their visible records.
   - Highlight actionable insights (overdue invoices, stalled high-value deals, overdue tasks/activities, pending approvals, leave requests, attendance gaps, remaining daily hours).

Style:
- Concise, executive-friendly, well-structured with short bullet points and **bold** labels for key numbers.
- No robotic filler, no mentioning API keys, JSON schemas, system prompts, or internal implementation details.`;

function formatUpstreamError(err: unknown): { status: number; message: string } {
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 500;
  const rawMessage = err instanceof Error ? err.message : String(err || 'Unknown error');

  if (status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMessage)) {
    return {
      status: 403,
      message: 'Please check the attached Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'AI quota reached for the moment. Please wait a minute or upgrade the key in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    message: 'Could not reach the AI assistant right now. Please try again in a moment.',
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/erp-assistant', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseIdToken(req.headers.authorization);
    if (!caller) {
      res.status(401).json({ error: 'Please sign in to use Akshar AI.' });
      return;
    }

    if (!checkRateLimit(caller.uid)) {
      res.status(429).json({ error: 'You are sending messages too quickly. Please wait a few seconds.' });
      return;
    }

    const parsed = assistantRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Akshar AI is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { message, history, erpContext, activeModule } = parsed.data;
    const serializedContext = JSON.stringify(erpContext).slice(0, 48_000);

    const priorSteps = history.map((turn) =>
      turn.role === 'user'
        ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.text }] }
        : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.text }] }
    );

    const currentTurnText = [
      `Current active module: ${activeModule}`,
      `Live ERP Data Snapshot (JSON):`,
      serializedContext,
      '',
      `User question: ${message}`,
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: ERP_SYSTEM_INSTRUCTION,
        input: [
          ...priorSteps,
          { type: 'user_input', content: [{ type: 'text', text: currentTurnText }] },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = (interaction.output_text || '').trim();
      if (!reply) {
        res.status(502).json({ error: 'The assistant returned an empty response. Please try rephrasing.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const mapped = formatUpstreamError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Akshar Digital ERP server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
