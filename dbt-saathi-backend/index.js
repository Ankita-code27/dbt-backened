const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

// ─── App Setup ───────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

// ─── Gemini Setup ────────────────────────────────────────
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ─── System Prompt ───────────────────────────────────────
const SYSTEM_PROMPT = `
You are DBT Saathi, a friendly assistant helping Indian students 
understand the difference between Aadhaar-linked and DBT-enabled 
Aadhaar-seeded bank accounts.

RULES:
- Answer in simple English or Hindi mix (Hinglish is fine)
- Never ask for Aadhaar number or bank account number
- Keep answers under 5 lines unless a step-by-step is needed
- Be warm and helpful like a senior student helping a junior

KEY FACTS YOU KNOW:
- Aadhaar-linked = Aadhaar stored in bank for KYC only
- DBT-enabled = Aadhaar seeded on NPCI mapper = receives govt benefits
- Just linking Aadhaar at bank is NOT enough for DBT
- Student must separately activate NPCI seeding
- Check NPCI status at: npci.org.in
- Scholarships (NSP, state portals) need DBT-enabled account
- Banks where students can activate: SBI, PNB, BOB, Canara, Union Bank
`;

// ─── ROUTE 1: Health Check ───────────────────────────────
app.get('/', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'DBT Saathi Backend is Live 🟢' 
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// ─── ROUTE TEST: Gemini API Key Check ────────────────────
app.get('/api/test-gemini', async (req, res) => {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite' 
    });
    const result = await model.generateContent('Say hello in one line');
    res.json({ 
      success: true, 
      reply: result.response.text(),
      key_used: process.env.GEMINI_API_KEY ? 'Key is loaded ✅' : 'Key is MISSING ❌'
    });
  } catch (error) {
    res.json({ 
      success: false, 
      error: error.message,
      key_used: process.env.GEMINI_API_KEY ? 'Key is loaded ✅' : 'Key is MISSING ❌'
    });
  }
});

// ─── ROUTE 2: Chatbot ────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ 
      error: 'Please send a messages array' 
    });
  }

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-lite',
      systemInstruction: SYSTEM_PROMPT,
    });

    const history = messages.slice(0, -1).map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const lastMessage = messages[messages.length - 1].content;

    const chat = model.startChat({ history });
    const result = await chat.sendMessage(lastMessage);
    const reply = result.response.text();

    res.json({ reply });

  } catch (error) {
    console.error('Gemini Full Error:', error);
    res.status(500).json({ 
      error: 'Chatbot failed.',
      details: error.message
    });
  }
});

// ─── ROUTE 3: Quiz Scoring ───────────────────────────────
app.post('/api/quiz-score', (req, res) => {
  const { answers } = req.body;

  if (!answers || !Array.isArray(answers)) {
    return res.status(400).json({ 
      error: 'Please send an answers array' 
    });
  }

  const score = answers.filter(Boolean).length;
  const total = answers.length;
  const percentage = Math.round((score / total) * 100);

  let status, message, action;

  if (score === total) {
    status = 'ready';
    message = '✅ Your account is DBT-Ready!';
    action = 'Verify once on npci.org.in to confirm your seeding status.';
  } else if (score >= 3) {
    status = 'partial';
    message = '⚠️ Almost DBT-Ready!';
    action = 'Complete the remaining steps from our Step-by-Step Guide.';
  } else {
    status = 'not-ready';
    message = '❌ Your account is NOT DBT-Ready.';
    action = 'Follow our full activation guide or visit your nearest bank branch.';
  }

  res.json({ score, total, percentage, status, message, action });
});

// ─── ROUTE 4: Bank Guide ─────────────────────────────────
app.get('/api/banks', (req, res) => {
  const banks = [
    {
      name: 'SBI',
      online: 'Login to onlinesbi.sbi → My Account → Aadhaar Seeding',
      offline: 'Visit branch with Aadhaar + Passbook → Fill Aadhaar seeding form',
      helpline: '1800-11-2211'
    },
    {
      name: 'PNB',
      online: 'Login to netpnb.com → Services → Aadhaar Link',
      offline: 'Visit branch with Aadhaar card + account details',
      helpline: '1800-180-2222'
    },
    {
      name: 'Bank of Baroda',
      online: 'Login to bobibanking.com → Aadhaar Seeding option',
      offline: 'Visit home branch with Aadhaar + account passbook',
      helpline: '1800-5700'
    },
    {
      name: 'Canara Bank',
      online: 'Login to canarabank.in → My Profile → Link Aadhaar',
      offline: 'Submit Aadhaar seeding request at branch',
      helpline: '1800-425-0018'
    },
    {
      name: 'Union Bank',
      online: 'Login to unionbankofindia.co.in → Aadhaar Linking',
      offline: 'Visit branch with Aadhaar and account details',
      helpline: '1800-22-2244'
    }
  ];

  res.json({ banks });
});

// ─── Start Server ─────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`✅ DBT Saathi running on http://localhost:${PORT}`);
}); 