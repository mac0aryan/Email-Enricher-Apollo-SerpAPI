# Company Enrichment — Node.js Backend

A direct Node.js equivalent of the n8n workflow for enriching a list of companies with top executive contacts via Apollo.io.

## How it mirrors the n8n workflow

| n8n Node | Code Location |
|---|---|
| Webhook (POST) | `src/index.js` — Express route |
| Parse Input | `src/index.js` — body parsing |
| Extract CSV | `src/csvUtils.js` — `parseCSV()` |
| Attach Meta | `src/workflow.js` — spread into each row |
| Loop Companies | `src/workflow.js` — `for` loop |
| Google Search | `src/serpapi.js` — `searchCompanyWebsite()` |
| Extract Domain | `src/serpapi.js` — `extractDomain()` |
| Get Top People | `src/apollo.js` — `getTopPeople()` |
| Map People | `src/apollo.js` — `mapPeople()` |
| Loop Over People | `src/workflow.js` — inner `for` loop |
| Enrich Person | `src/apollo.js` — `enrichPerson()` |
| FormatPerson | `src/apollo.js` — `formatPerson()` |
| If (_skip check) | `src/workflow.js` — `if (formatted._skip)` |
| Insert row (DataTable) | `src/workflow.js` — `allContacts.push()` |
| Get row(s) + Convert to File | `src/workflow.js` — `csv-stringify` |
| Respond CSV | `src/index.js` — `res.send(csvOutput)` |

---

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Edit `.env` and set:
```
SERPAPI_KEY=your_serpapi_key_here
PORT=3000
```
Get a SerpAPI key free at https://serpapi.com

### 3. Start the server
```bash
npm start
# or for auto-reload during dev:
npm run dev
```

---

## Usage

Send a `multipart/form-data` POST request to `/upload-companies-data`.

### Fields

| Field | Type | Required | Description |
|---|---|---|---|
| `apolloApiKey` | string | ✅ | Your Apollo.io API key |
| `file` | CSV file | ✅ | CSV with a `company` column |
| `roles` | string or JSON array | ❌ | Title filters (default: CEO, CHRO, Country Head, Chairman) |

### curl example
```bash
curl -X POST http://localhost:3000/upload-companies-data \
  -F "apolloApiKey=YOUR_APOLLO_KEY" \
  -F "roles=[\"CEO\",\"CTO\"]" \
  -F "file=@sample-companies.csv" \
  --output enriched-contacts.csv
```

### Postman
- Method: POST
- URL: `http://localhost:3000/upload-companies-data`
- Body: form-data
  - `apolloApiKey` → your key
  - `roles` → `["CEO","CTO"]`
  - `file` → select your CSV file

---

## CSV Input Format

The CSV must have a `company` column (case-insensitive):
```csv
company
Infosys
Wipro
Reliance Industries
```

## CSV Output Format

```csv
company,name,title,email,email_status
Infosys,Salil Parekh,CEO,s.parekh@infosys.com,verified
```

---

## Bug fixes vs original n8n workflow

1. **`name` was only `first_name`** — Map People node used `person.first_name` for the `name` field, so last names were always lost. Fixed to `first_name + last_name`.

2. **DataTable not cleared between runs** — The n8n workflow accumulated rows in the DataTable without clearing it, so repeated runs would append duplicates. In this code, results are in-memory per-request (no duplicates). See `src/dataTable.js` for optional SQLite persistence.

3. **`Loop Over People` → `Loop Companies` back-edge** — In n8n the "done" output of `Loop Over People` fed back into `Loop Companies`. This is naturally handled by the nested for-loops here.

---

## Optional: SQLite persistence

If you want rows to persist across requests (like the n8n DataTable):

```bash
npm install better-sqlite3
```

Then in `src/workflow.js`, replace the `allContacts` array with calls to:
```js
const { initDB, insertContact, getAllContacts } = require('./dataTable');
```

See `src/dataTable.js` for full API.
