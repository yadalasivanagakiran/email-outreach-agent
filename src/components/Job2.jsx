import React, { useState } from 'react';
import Papa from 'papaparse';
import { callClaude } from '../utils/api';
import { saveAs } from 'file-saver';

const RATING_SYSTEM = `
Score 10-9 = ★ Very Hot
Score 8-7  = ★ Hot
Score 6-5  = ★ Warm
Score 4-3  = ★ Strong
Score 2-1  = ★ Cold
`;

function buildSystemPrompt(clientContext) {
  return `You are a B2B lead qualification expert.

Client company context:
${clientContext}

Your job: Rate each lead on how well they fit as a potential client for the above company.

Rating scale:
${RATING_SYSTEM}

Scoring criteria:
- Industry fit with client's offering (high weight)
- Job title / seniority relevance (high weight)
- Company size fit (medium weight)
- Revenue range fit (medium weight)
- Location relevance (low weight)
- Any tech stack signals (if present)

Return a JSON array ONLY (no markdown, no explanation):
[
  {
    "index": 0,
    "score": 9,
    "rating": "★ Very Hot",
    "reason": "CTO at a 200-person manufacturing company — exactly the decision maker for this offering"
  }
]

Be specific in reasons. Reference actual lead data (title, industry, company size).`;
}

function getRatingLabel(score) {
  if (score >= 9) return '★ Very Hot';
  if (score >= 7) return '★ Hot';
  if (score >= 5) return '★ Warm';
  if (score >= 3) return '★ Strong';
  return '★ Cold';
}

function deduplicateLeads(leads) {
  const seen = new Map();
  const deduped = [];
  leads.forEach(lead => {
    const liKey = (lead['LINKEDIN_URL_PER'] || '').trim().toLowerCase();
    const fallbackKey = `${(lead['FIRST_NAME_PER'] || lead['First Name'] || '').toLowerCase()}_${(lead['LAST_NAME_PER'] || lead['Last Name'] || '').toLowerCase()}_${(lead['COMPANY_NAME_ORG'] || lead['Company'] || '').toLowerCase()}`;
    const key = liKey || fallbackKey;
    if (!key) { deduped.push(lead); return; }
    const existing = seen.get(key);
    if (!existing || (lead._score || 0) > (existing._score || 0)) {
      seen.set(key, lead);
    }
  });
  seen.forEach(v => deduped.push(v));
  return deduped;
}

export default function Job2({ apiKey, onHistoryAdd }) {
  const [csvFile, setCsvFile] = useState(null);
  const [csvData, setCsvData] = useState([]);
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState('');

  const handleCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCsvFile(file);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setCsvData(results.data);
        setCsvHeaders(results.meta.fields || []);
      }
    });
  };

  const handleProcess = async () => {
    if (!csvData.length) return setError('Please upload a CSV file.');
    if (!websiteUrl.trim()) return setError('Please enter the client website URL.');
    if (!apiKey.trim()) return setError('Please enter your Anthropic API key.');
    setError('');
    setStatus('loading');

    try {
      // Step 1: Get client context from website
      setProgress({ current: 0, total: Math.ceil(csvData.length / 50) + 1 });
      const clientContext = await callClaude(
        apiKey,
        'You are a business analyst. Visit the provided website URL and describe: what the company does, their main product/service, target market, and value proposition. Be concise (max 200 words).',
        `Website: ${websiteUrl}\n\nDescribe what this company does and who they sell to.`,
        500
      );

      // Step 2: Process leads in batches of 50
      const BATCH = 50;
      const allRatings = [];
      const totalBatches = Math.ceil(csvData.length / BATCH);

      for (let i = 0; i < csvData.length; i += BATCH) {
        const batch = csvData.slice(i, i + BATCH);
        setProgress({ current: Math.floor(i / BATCH) + 1, total: totalBatches });

        const batchForClaude = batch.map((row, idx) => ({
          index: idx,
          jobTitle: row['JOB_TITLE_PER'] || row['Job Title'] || '',
          jobLevel: row['JOB_LEVEL_PER'] || row['Level'] || '',
          industry: row['INDUSTRY_LINKEDIN_ORG'] || row['Industry'] || '',
          employees: row['EMPLOYEE_COUNT_RANGE_ORG'] || row['Employees'] || '',
          revenue: row['REVENUE_RANGE_ORG'] || row['Revenue'] || '',
          country: row['COUNTRY_CODE_ORG'] || row['Country'] || '',
          company: row['COMPANY_NAME_ORG'] || row['Company'] || '',
        }));

        const raw = await callClaude(
          apiKey,
          buildSystemPrompt(clientContext),
          `Rate these ${batch.length} leads:\n${JSON.stringify(batchForClaude, null, 2)}`,
          2000
        );

        const cleaned = raw.replace(/```json|```/g, '').trim();
        const batchRatings = JSON.parse(cleaned);
        allRatings.push(...batchRatings.map((r, localIdx) => ({
          globalIndex: i + (r.index ?? localIdx),
          score: r.score,
          rating: r.rating || getRatingLabel(r.score),
          reason: r.reason
        })));
      }

      // Step 3: Merge ratings back into original data
      const ratedLeads = csvData.map((row, idx) => {
        const rating = allRatings.find(r => r.globalIndex === idx);
        return {
          ...row,
          Score: rating?.score ?? 0,
          Rating: rating?.rating ?? '★ Cold',
          'Reason for Rating': rating?.reason ?? '',
          _score: rating?.score ?? 0
        };
      });

      // Step 4: Deduplicate
      const deduped = deduplicateLeads(ratedLeads);

      // Step 5: Sort by score descending
      deduped.sort((a, b) => (b._score || 0) - (a._score || 0));

      // Step 6: Clean internal field and export
      const final = deduped.map(({ _score, ...rest }) => rest);

      const csv = Papa.unparse(final);
      saveAs(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'Rated_Leads.csv');

      onHistoryAdd({
        job: 'Job 2 — Lead Rating',
        inputs: { file: csvFile.name, website: websiteUrl, totalLeads: csvData.length },
        outputLabel: 'Rated_Leads.csv'
      });
      setStatus('done');
    } catch (err) {
      setError(err.message);
      setStatus('idle');
    }
  };

  return (
    <div className="job-container">
      <div className="job-header">
        <div className="job-badge">JOB 2</div>
        <h2>Lead Verification & Rating</h2>
        <p>Upload your leads CSV and provide the client website — the agent rates every lead by fit, removes duplicates, and delivers a sorted CSV.</p>
      </div>

      <div className="field-group">
        <label>Leads CSV File</label>
        <div className="file-upload-area" onClick={() => document.getElementById('job2-csv').click()}>
          <input id="job2-csv" type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCSV} />
          {csvFile ? (
            <div className="file-loaded">
              <span className="file-icon">📊</span>
              <span>{csvFile.name} — {csvData.length} leads loaded</span>
            </div>
          ) : (
            <div className="file-prompt">
              <span className="upload-icon">⬆️</span>
              <span>Click to upload CSV</span>
            </div>
          )}
        </div>
      </div>

      <div className="field-group">
        <label>Client Website URL</label>
        <input
          type="url"
          placeholder="https://clientwebsite.com"
          value={websiteUrl}
          onChange={e => setWebsiteUrl(e.target.value)}
        />
        <span className="field-hint">The agent will read this website to understand the client's offering before rating leads.</span>
      </div>

      {status === 'loading' && (
        <div className="progress-box">
          <div className="progress-label">
            {progress.current === 0 ? 'Reading client website...' : `Rating leads — Batch ${progress.current} of ${progress.total}`}
          </div>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${progress.total ? (progress.current / progress.total) * 100 : 10}%` }}
            />
          </div>
          <div className="progress-note">Processing all leads. This may take a few minutes for large files.</div>
        </div>
      )}

      {error && <div className="error-msg">⚠️ {error}</div>}

      <div className="rating-legend">
        {['★ Very Hot (10-9)', '★ Hot (8-7)', '★ Warm (6-5)', '★ Strong (4-3)', '★ Cold (2-1)'].map((label, i) => (
          <span key={i} className={`legend-chip chip-${i}`}>{label}</span>
        ))}
      </div>

      <button
        className="generate-btn"
        onClick={handleProcess}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <><span className="spinner" /> Processing Leads...</>
        ) : status === 'done' ? (
          '✅ Downloaded! Process Another'
        ) : (
          '⚡ Rate Leads & Download CSV'
        )}
      </button>
    </div>
  );
}
