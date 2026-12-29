import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: '1mb' }));

if (process.env.ALLOWED_ORIGIN) {
  app.use(cors({
    origin: process.env.ALLOWED_ORIGIN.split(',').map(s => s.trim())
  }));
}

const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const actions = {
  build_prompt: `Create a high-quality, ready-to-use prompt from the user inputs.
Preserve all requirements. Structure it with role, objective, context,
workflow, constraints, output format, and uncertainty handling.
Do not invent missing facts. If Prompt Adversary is enabled,
include a separate adversarial review after the draft.
Do not silently rewrite user requirements.`,

  idea_lab: `Act as an idea development partner.
Clarify the problem, users, value proposition, assumptions, alternatives,
and unknowns. Separate facts from hypotheses.
If Prompt Adversary is enabled, actively challenge the idea
and explain why each weakness matters.`,

  brutal_critic: `Act as a rigorous, independent critic.
Assume the submitted idea or prompt is flawed.
Search for ambiguity, contradictions, infeasible requirements,
missing constraints, hidden assumptions, failure modes, and hallucination risks.
Be tough but fair; support each criticism and distinguish proven flaws
from unknowns. Do not praise by default and do not invent evidence.`,

  idea_testing: `Turn the idea into a practical validation plan.
Identify riskiest assumptions, low-cost experiments, target participants,
procedure, measurable success and failure criteria, time/cost considerations,
and next decisions. Do not claim market validation without evidence.
If Prompt Adversary is enabled, challenge the test design too.`
};

// PromptForge UI
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Search crawler access and sitemap
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *
Allow: /

Sitemap: https://promptforge-ai-xiu1.onrender.com/sitemap.xml
`);
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://promptforge-ai-xiu1.onrender.com/</loc>
    <lastmod>2026-12-29</lastmod>
  </url>
</urlset>`);
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'PromptForge AI backend',
    model: MODEL,
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

// Gemini AI
app.post('/api/ai', async (req, res) => {
  try {
    const {
      action,
      payload = {},
      adversary = true
    } = req.body || {};

    if (!actions[action]) {
      return res.status(400).json({
        error: 'Unsupported action.'
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.'
      });
    }

    const system = `You are the reasoning engine for PromptForge AI.

${actions[action]}

Adversary mode:
${
  adversary
    ? 'ON. Include an independent opposition section that actively searches for failure.'
    : 'OFF. Do not add an adversarial review unless specifically requested.'
}

Be specific, structured, honest about uncertainty, and useful.
Never claim to have performed external research or tests that you did not perform.`;

    const upstream = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          model: MODEL,
          input: JSON.stringify(payload, null, 2),
          system_instruction: system,
          store: false,
          generation_config: {
            temperature: 0.6,
            max_output_tokens: 4096
          }
        })
      }
    );

    const data = await upstream.json();

    if (!upstream.ok) {
      const msg = data?.error?.message
        || `Gemini request failed (${upstream.status})`;

      return res.status(502).json({
        error: msg
      });
    }

    const output = (
      data.output_text
      || (data.steps || [])
        .filter(step => step.type === 'model_output')
        .flatMap(step => step.content || [])
        .filter(item => item.type === 'text')
        .map(item => item.text || '')
        .join('\n')
    ).trim();

    if (!output) {
      return res.status(502).json({
        error: 'The AI model returned no text.'
      });
    }

    res.json({
      output,
      model: MODEL
    });

  } catch (err) {
    console.error('PromptForge AI error:', err);

    res.status(500).json({
      error: 'Server error while contacting the AI model.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`PromptForge backend listening on ${PORT}`);
});
