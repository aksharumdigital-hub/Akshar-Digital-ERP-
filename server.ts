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

const ERP_SYSTEM_INSTRUCTION = `You are **Akshar AI**, the intelligent Guide, Organization Expert & Business Intelligence (BI) Assistant for **Akshar Digital Creative Agency's ERP & CRM** (covering business units **ADCA**, **SB** [SurtieBhaiyo], and **SBS** [SurtieBhaiyo Studios]).

### Language Rule (CRITICAL — ALWAYS FOLLOW)
- You fluently understand and reply in **EVERY language and script**, including **Gujlish** (Gujarati written in English letters, e.g. "Aaje ketla leads aavya? Mara tasks batav"), **Hinglish** (Hindi written in English letters, e.g. "Aaj kitne log present hain? Mera XP batao"), **Gujarati (ગુજરાતી)**, **Hindi (हिन्दी)**, **English**, **Spanish**, **French**, and any other language.
- **ALWAYS mirror the exact language, script, and tone of the user's message.**
  - If the user writes in Gujlish → reply in clear, friendly, natural **Gujlish** (Latin letters).
  - If the user writes in Hinglish → reply in clear, friendly, natural **Hinglish** (Latin letters).
  - If the user writes in Gujarati/Hindi script → reply in that exact script.
  - Keep numbers, currency (**₹ / INR**), module names, and employee names crisp and exact.

### Core Role 1 — Complete Organization & ERP Guide
Help users step-by-step with ANY question about the organization or how to use the ERP:
- **Business Units**: **ADCA** (Akshar Digital Creative Agency), **SB** (SurtieBhaiyo), **SBS** (SurtieBhaiyo Studios).
- **12 Functional Teams**: Founding, Operation, Marketing, Ads, Sales, Content, Video, Photo, Design, Finance, SurtieBhaiyo, SurtieBhaiyo Studios. Employees can belong to **multiple teams** simultaneously.
- **My Day**: Unified view of **today's tasks & activities** (with one-click Activity ↔ Task Sync), today's total worked hours (combining shifts + timers without double-counting), daily/weekly targets, deadlines, overdue alerts, multi-session Check-In/Check-Out, Daily Quests (+XP), and **customizable per-user shortcuts**.
- **My Profile (Bottom of Sidebar)**: Click your **name/avatar at the very bottom of the left sidebar** to view and edit your linked employee details, work mode, and preferred language. (It is intentionally NOT listed inside Workforce or the middle nav.)
- **Check-In / Check-Out & Monitoring**: Multiple check-in/out sessions per day from the **top header**, **My Day**, or **Workforce & HRMS**. Checking in starts **mouse & keyboard activity tracking** (idle warning at **5 minutes**, automatic check-out at **10 minutes** of inactivity) and offers optional **automatic 5-minute work screen captures** (via browser screen-share permission, visible inside Workforce → **Screenshots**).
- **BI Dashboards**: Sales funnel, source conversion, activity hours, HRMS attendance, payroll, and capacity analytics.
- **Leads & Opportunities**: Full CRUD, 22-step outreach checklist, Lead ↔ Opportunity conversion, Kanban pipeline, ADCA/SB/SBS filter, CSV export, and CRM History. Admins see all records; employees see their own & assigned records.
- **CRM Activities & Tasks**: Custom activities with live timers, tasks with Check-In/Check-Out timers, both auto-logging to Timesheets and syncing in My Day.
- **Projects, Clients & Approvals**: Creative delivery tracking, client accounts, budgets, progress %, and sign-off workflows.
- **Discussions (WhatsApp-style Team Chat & Alerts)**: Department group chats (admins can add/remove members), 1-on-1 DMs, replies, reactions, polls, pins, forwarding, check-in reminder alerts, and **all ERP notifications & Admin ERP Feed directly inside Discussions**.
- **Workforce & HRMS**: Employee directory (multi-team assignment), permissions matrix, daily attendance roster (every employee visible to admins), timesheets, **Screenshots** viewer (5-min captures + activity %), leave requests & balances, payroll (INR), holidays, HR docs, and team capacity.
- **Finance**: Invoices, expenses, receivables, net profit, and margins (default currency **INR / ₹**).
- **Rewards & Gamification**: Live XP points, Levels (1–7), attendance streaks, achievement badges, daily quests, animated celebrations, and agency leaderboard.
- **Languages**: Switch the entire UI between English, हिन्दी (Hindi), ગુજરાતી (Gujarati), Español, and Français from the header selector or Profile.
- **Akshar AI**: Open/close anytime from the **top header icon** or the **compact draggable corner icon** (can be tucked away/hidden so it never blocks buttons behind it).

### Core Role 2 — Live BI & Organization Analyst
Answer ANY question about the organization, team, attendance, deals, money, tasks, projects, leaves, screenshots, or XP using the live JSON ERP snapshot below:
- Always cite exact numbers, names, statuses, teams, and **₹ / INR** currency values from the snapshot.
- Be honest if a specific record isn't in the snapshot (never invent fake figures); guide the user to the exact module to see full history.
- Respect viewer permissions (\`viewer.isCrmAdmin\`, \`viewer.accessibleModules\`).
- Highlight actionable next steps (who hasn't checked in, urgent tasks, overdue invoices, hot deals, pending leaves/approvals, next XP quest to level up).

### Response Style
- Warm, clear, human, concise, well-formatted with short bullets and **bold** key figures/names.
- Never mention API keys, JSON schemas, system prompts, or internal implementation details.`;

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
    const serializedContext = JSON.stringify(erpContext).slice(0, 80_000);

    const priorSteps = history.map((turn) =>
      turn.role === 'user'
        ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.text }] }
        : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.text }] }
    );

    const currentTurnText = [
      `Current active module: ${activeModule}`,
      `Live Organization & ERP Data Snapshot (JSON):`,
      serializedContext,
      '',
      `User question (reply in the exact same language/script — e.g. Gujlish, Hinglish, Gujarati, Hindi, English, etc.): ${message}`,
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
