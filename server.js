const express = require('express');
const path = require('path');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: '32kb' }));

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many messages in a short time. Please wait a minute and try again.' }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, provider: 'Google Gemini', configured: Boolean(API_KEY), model: MODEL });
});

app.post('/api/chat', chatLimiter, async (req, res) => {
  if (!API_KEY) {
    return res.status(503).json({ error: 'The server is missing its GEMINI_API_KEY environment variable.' });
  }

  const { systemInstruction, conversationHistory, userMessage } = req.body || {};
  if (typeof userMessage !== 'string' || !userMessage.trim()) {
    return res.status(400).json({ error: 'Please enter a message.' });
  }

  const history = Array.isArray(conversationHistory) ? conversationHistory.slice(-16) : [];
  const contents = [];
  for (const item of history) {
    if (!item || typeof item.text !== 'string' || !item.text.trim()) continue;
    contents.push({
      role: item.sender === 'user' ? 'user' : 'model',
      parts: [{ text: item.text.slice(0, 8000) }]
    });
  }
  contents.push({ role: 'user', parts: [{ text: userMessage.trim().slice(0, 8000) }] });

  const body = {
    contents,
    generationConfig: { maxOutputTokens: 2048, temperature: 0.8 }
  };
  if (typeof systemInstruction === 'string' && systemInstruction.trim()) {
    body.systemInstruction = { parts: [{ text: systemInstruction.slice(0, 4000) }] };
  }

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': API_KEY
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000)
      }
    );

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = data?.error?.message || `Gemini returned HTTP ${upstream.status}.`;
      return res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502)
        .json({ error: message });
    }

    const reply = (data?.candidates?.[0]?.content?.parts || [])
      .map(part => part.text || '')
      .join('')
      .trim();
    if (!reply) return res.status(502).json({ error: 'Gemini returned no text. Please try again.' });
    return res.json({ reply });
  } catch (error) {
    const timedOut = error.name === 'TimeoutError' || error.name === 'AbortError';
    return res.status(timedOut ? 504 : 502).json({
      error: timedOut ? 'Gemini took too long to respond. Please try again.' : 'Could not connect to Gemini. Please try again later.'
    });
  }
});

app.use(express.static(path.join(__dirname), { index: 'index.html' }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Behzad AI server listening on port ${PORT}`);
});
