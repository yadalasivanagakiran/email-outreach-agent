import React, { useState } from 'react';
import Papa from 'papaparse';
import { callClaude } from '../utils/api';
import { generateScriptsDoc } from '../utils/docGenerator';

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function buildScriptPrompt(clientContext, industry, icpContext) {
  return `You are an elite B2B cold email copywriter.

Client company: ${clientContext}
Target industry: ${industry}
Target personas/ICP: ${icpContext}

Write a 3-step cold email outreach sequence for this industry. Each step must be highly specific to this industry's pain points and the client's offering.

STRICT word count rules:
- Email 1 (Initial): 110-120 words (tolerance ±5, so 105-125 acceptable)
- Email 2 (Follow-up): 80-90 words (tolerance ±5, so 75-95 acceptable)  
- Email 3 (2nd Follow-up): 50-60 words (tolerance ±5, so 45-65 acceptable)

For each email, provide:
- 3 subject line variants (curiosity-driven, industry-specific, not salesy)
- 3 script variants (different angles/hooks)

Subject lines must be: attention-grabbing, create curiosity, industry-relevant, NOT generic.

Return JSON ONLY (no markdown):
{
  "industry": "${industry}",
  "steps": [
    {
      "emailNumber": 1,
      "targetWords": "110-120",
      "subjects": ["subject1", "subject2", "subject3"],
      "scripts": ["full email script 1", "full email script 2", "full email script 3"]
    },
    {
      "emailNumber": 2,
      "targetWords": "80-90",
      "subjects": ["subject1", "subject2", "subject3"],
      "scripts": ["full email script 1", "full email script 2", "full email script 3"]
    },
    {
      "emailNumber": 3,
      "targetWords": "50-60",
      "subjects": ["subject1", "subject2", "subject3"],
      "scripts": ["full email script 1", "full email script 2", "full email script 3"]
    }
  ]
}`;
}

const WORD_RANGES = [[105, 125], [75, 95], [45, 65]];

export default function Job3({ apiKey, onHistoryAdd }) {
  const [csvFile, setCsvFile] = useState(null);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [icpContext, setIcpContext] = useState('');
  const [detectedIndustries, setDetectedIndustries] = useState([]);
  const [selectedIndustries, setSelectedIndustries] = useState([]);
  const [status, setStatus] = useState('idle');
  const [currentIndustry, setCurrentIndustry] = useState('');
  const [error, setError] = useState('');

  const handleCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCsvFile(file);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const fields = results.meta.fields || [];
        const industryCol = fields.find(f => f.toLowerCase().includes('industry'));
        if (industryCol) {
          const unique = [...new Set(results.data.map(r => r[industryCol]).filter(Boolean))];
          setDetectedIndustries(unique);
        }
      }
    });
  };

  const toggleIndustry = (ind) => {
    setSelectedIndustries(prev =>
      prev.includes(ind) ? prev.filter(i => i !== ind) : [...prev, ind]
    );
  };

  const handleGenerate = async () => {
    if (!websiteUrl.trim()) return setError('Please enter the client website URL.');
    if (!selectedIndustries.length) return setError('Please select at least one industry.');
    if (!apiKey.trim()) return setError('Please enter your Anthropic API key.');
    setError('');
    setStatus('loading');

    try {
      // Get client context
      setCurrentIndustry('Reading client website...');
      const clientContext = await callClaude(
        apiKey,
        'You are a business analyst. Describe what this company does, their main product/service, target market, and value proposition. Be concise (max 150 words).',
        `Website: ${websiteUrl}\n\nWhat does this company do and who do they serve?`,
        400
      );

      const allScripts = [];

      for (const industry of selectedIndustries) {
        setCurrentIndustry(`Generating scripts for: ${industry}`);

        let parsed = null;
        let attempts = 0;

        while (attempts < 3) {
          attempts++;
          const raw = await callClaude(
            apiKey,
            buildScriptPrompt(clientContext, industry, icpContext || 'Decision makers including C-suite, VPs, Directors'),
            `Generate the 3-step email sequence for the ${industry} industry.`,
            3000
          );

          const cleaned = raw.replace(/```json|```/g, '').trim();
          parsed = JSON.parse(cleaned);

          // Verify word counts
          const allInRange = parsed.steps.every((step, idx) => {
            const [min, max] = WORD_RANGES[idx];
            return step.scripts.every(s => {
              const wc = countWords(s);
              return wc >= min && wc <= max;
            });
          });

          if (allInRange) break;
          if (attempts === 3) break; // Use whatever we have
        }

        if (parsed) allScripts.push(parsed);
      }

      await generateScriptsDoc(allScripts);
      onHistoryAdd({
        job: 'Job 3 — Script Designer',
        inputs: { website: websiteUrl, industries: selectedIndustries },
        outputLabel: 'Email_Scripts.docx'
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
        <div className="job-badge">JOB 3</div>
        <h2>Email Script Designer</h2>
        <p>Upload leads CSV to detect industries, provide the client website — the agent writes tailored 3-step sequences with subject line variants.</p>
      </div>

      <div className="field-group">
        <label>Client Website URL</label>
        <input
          type="url"
          placeholder="https://clientwebsite.com"
          value={websiteUrl}
          onChange={e => setWebsiteUrl(e.target.value)}
        />
      </div>

      <div className="field-group">
        <label>Upload Leads CSV (to detect industries)</label>
        <div className="file-upload-area" onClick={() => document.getElementById('job3-csv').click()}>
          <input id="job3-csv" type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCSV} />
          {csvFile ? (
            <div className="file-loaded">
              <span className="file-icon">📊</span>
              <span>{csvFile.name} — {detectedIndustries.length} industries detected</span>
            </div>
          ) : (
            <div className="file-prompt">
              <span className="upload-icon">⬆️</span>
              <span>Click to upload CSV</span>
            </div>
          )}
        </div>
      </div>

      {detectedIndustries.length > 0 && (
        <div className="field-group">
          <label>Select Industries to Generate Scripts For</label>
          <div className="industry-grid">
            {detectedIndustries.map(ind => (
              <button
                key={ind}
                className={`industry-chip ${selectedIndustries.includes(ind) ? 'selected' : ''}`}
                onClick={() => toggleIndustry(ind)}
              >
                {selectedIndustries.includes(ind) ? '✓ ' : ''}{ind}
              </button>
            ))}
          </div>
          <span className="field-hint">{selectedIndustries.length} industri{selectedIndustries.length === 1 ? 'y' : 'ies'} selected</span>
        </div>
      )}

      <div className="field-group">
        <label>ICP Context (Optional)</label>
        <textarea
          placeholder="Describe the target personas e.g. CTOs and IT Directors at mid-size manufacturing companies looking to modernize infrastructure..."
          value={icpContext}
          onChange={e => setIcpContext(e.target.value)}
          rows={3}
        />
      </div>

      <div className="script-specs">
        <div className="spec-item"><span className="spec-num">1</span><span>Email 1: 110–120 words · 3 subject variants · 3 script variants</span></div>
        <div className="spec-item"><span className="spec-num">2</span><span>Email 2 Follow-up: 80–90 words · 3 subject variants · 3 script variants</span></div>
        <div className="spec-item"><span className="spec-num">3</span><span>Email 3 Final: 50–60 words · 3 subject variants · 3 script variants</span></div>
      </div>

      {status === 'loading' && (
        <div className="progress-box">
          <div className="progress-label">⚡ {currentIndustry}</div>
          <div className="progress-bar">
            <div className="progress-fill indeterminate" />
          </div>
        </div>
      )}

      {error && <div className="error-msg">⚠️ {error}</div>}

      <button
        className="generate-btn"
        onClick={handleGenerate}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <><span className="spinner" /> Writing Scripts...</>
        ) : status === 'done' ? (
          '✅ Downloaded! Generate Another'
        ) : (
          '⚡ Generate Scripts & Download Doc'
        )}
      </button>
    </div>
  );
}
