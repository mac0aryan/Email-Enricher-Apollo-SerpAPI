require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { processCompaniesWorkflow } = require('./workflow');

const app = express();

app.use(cors({
  origin: '*',                                    // allow all origins (like your n8n allowedOrigins: '*')
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

const upload = multer({ storage: multer.memoryStorage() });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));


// Mirrors: Webhook node (POST /upload-companies-data)
app.post('/upload-companies-data', upload.single('file'), async (req, res) => {
  console.log('\n========== NEW REQUEST ==========');

  // --- Mirrors: Parse Input node ---
  const apolloApiKey = req.body.apolloApiKey || '';
  let roles = ["CEO","CHRO","Country Head","Chairman"];
  const rolesRaw = roles;
  if (Array.isArray(rolesRaw)) {
    roles = rolesRaw;
  } else if (typeof rolesRaw === 'string') {
    try {
      roles = JSON.parse(rolesRaw);
    } catch {
      roles = rolesRaw.split(',').map(r => r.trim());
    }
  }

  if (!apolloApiKey) {
    return res.status(400).json({ error: 'apolloApiKey is required in form body' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'CSV file is required (field name: file)' });
  }

  console.log(`Apollo API Key: ${apolloApiKey.slice(0, 6)}...`);
  console.log(`Roles filter: ${JSON.stringify(roles)}`);
  console.log('=================================');
  console.log('Received file:', req.file?.originalname);
  console.log('File size:', req.file?.size, 'bytes');
  console.log('=================================');

  try {
    const csvBuffer = req.file.buffer;
    const csvOutput = await processCompaniesWorkflow(csvBuffer, apolloApiKey, roles);

    // --- Mirrors: Respond CSV node ---
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=enriched-contacts.csv');
    res.send(csvOutput);
  } catch (err) {
    console.error('Workflow error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Company Enrichment server running on http://localhost:${PORT}`);
  console.log(`POST http://localhost:${PORT}/upload-companies-data`);
  console.log(`  Form fields: apolloApiKey, roles (JSON array or comma-separated), file (CSV)\n`);
});
