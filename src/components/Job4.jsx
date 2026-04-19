import React, { useState } from 'react';
import Papa from 'papaparse';
import { callClaude } from '../utils/api';
import { generateAnalyticsDoc } from '../utils/docGenerator';

const BENCHMARKS = {
  openRate: { min: 40, max: 60, label: 'Open Rate' },
  replyRate: { min: 3, max: 8, label: 'Reply Rate' },
  positiveReply: { min: 1, max: 3, label: 'Positive Reply Rate' }
};

function cleanMetricValue(val) {
  if (!val || val === '-' || val === '–' || val === '' || val === 'null') return null;
  const str = String(val).trim();
  // Handle "75|4,272" format — take the first number
  const pipeMatch = str.match(/^([\d.]+)\s*\|/);
  if (pipeMatch) return parseFloat(pipeMatch[1]);
  // Handle plain numbers with commas
  const num = parseFloat(str.replace(/,/g, ''));
  return isNaN(num) ? null : num;
}

function preprocessCSV(data) {
  return data
    .filter(row => row['Name of the Campaign '] || row['Name of the Campaign'] || row['Campaign'])
    .map(row => {
      const name = row['Name of the Campaign '] || row['Name of the Campaign'] || row['Campaign'] || 'Unknown';
      const emails = cleanMetricValue(row['No. of emails'] || row['Emails']);
      const openRate = cleanMetricValue(row['Open rate'] || row['Open Rate']);
      const opened = cleanMetricValue(row['Opened']);
      const replyRate = cleanMetricValue(row['Reply rate'] || row['Reply Rate']);
      const positiveReply = cleanMetricValue(row['Postive reply'] || row['Positive reply'] || row['Positive Reply']);
      const date = row['Date'] || row['Period'] || '';

      return { name: name.trim(), date, emails, openRate, opened, replyRate, positiveReply };
    })
    .filter(r => r.name && r.name !== 'undefined');
}

const SYSTEM_PROMPT = `You are a senior email outreach strategist and performance analyst.

Industry benchmarks for cold email:
- Open Rate: 40-60% (below 40% = poor, above 60% = excellent)
- Reply Rate: 3-8% (below 3% = poor, above 8% = excellent)
- Positive Reply Rate: 1-3% (below 1% = poor, above 3% = excellent)

Analyze the campaign data provided. For each campaign:
1. Compare metrics vs benchmarks
2. Identify what is working and what is not
3. Flag missing data clearly

Then provide an overall report covering:
## Campaign-by-Campaign Analysis
(for each campaign: performance, vs benchmark, key observations)

## What Is Working
(specific campaigns and metrics performing well, why)

## What Is Not Working
(specific campaigns underperforming, root cause analysis)

## Where We Are Lagging
(exact gaps vs benchmarks with numbers)

## Where We Are On Track
(campaigns meeting or exceeding benchmarks)

## What To Change / Add / Stop
(actionable specific recommendations)

## Next Steps & Action Items
(prioritized list of immediate actions)

## Next Best ICPs To Target
(based on performance patterns, who should be targeted next)

## Client Report Summary
(3-4 sentence executive summary suitable to share with client)

Be specific with numbers. Reference actual campaign names. Use ## for section headers and - for bullet points.`;

export default function Job4({ apiKey, onHistoryAdd }) {
  const [csvFile, setCsvFile] = useState(null);
  const [csvData, setCsvData] = useState([]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState([]);

  const handleCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCsvFile(file);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const cleaned = preprocessCSV(results.data);
        setCsvData(cleaned);
        setPreview(cleaned.slice(0, 5));
      }
    });
  };

  const handleGenerate = async () => {
    if (!csvData.length) return setError('Please upload a campaign analytics CSV.');
    if (!apiKey.trim()) return setError('Please enter your Anthropic API key.');
    setError('');
    setStatus('loading');

    try {
      const campaignSummary = csvData.map(c => {
        const lines = [`Campaign: ${c.name}`];
        if (c.date) lines.push(`Period: ${c.date}`);
        if (c.emails !== null) lines.push(`Emails sent: ${c.emails}`);
        lines.push(`Open rate: ${c.openRate !== null ? c.openRate + '%' : 'INSUFFICIENT DATA'}`);
        lines.push(`Opened: ${c.opened !== null ? c.opened : 'INSUFFICIENT DATA'}`);
        lines.push(`Reply rate: ${c.replyRate !== null ? c.replyRate + '%' : 'INSUFFICIENT DATA'}`);
        lines.push(`Positive replies: ${c.positiveReply !== null ? c.positiveReply : 'INSUFFICIENT DATA'}`);
        return lines.join('\n');
      }).join('\n\n---\n\n');

      const report = await callClaude(
        apiKey,
        SYSTEM_PROMPT,
        `Analyze these campaigns:\n\n${campaignSummary}`,
        4000
      );

      await generateAnalyticsDoc(report);
      onHistoryAdd({
        job: 'Job 4 — Analytics Report',
        inputs: { file: csvFile.name, campaigns: csvData.length },
        outputLabel: 'Analytics_Report.docx'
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
        <div className="job-badge">JOB 4</div>
        <h2>Analytics Report & Next Steps</h2>
        <p>Upload your Instantly campaign CSV — the agent analyses every campaign against industry benchmarks and generates a full actionable report.</p>
      </div>

      <div className="field-group">
        <label>Campaign Analytics CSV (from Instantly)</label>
        <div className="file-upload-area" onClick={() => document.getElementById('job4-csv').click()}>
          <input id="job4-csv" type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCSV} />
          {csvFile ? (
            <div className="file-loaded">
              <span className="file-icon">📈</span>
              <span>{csvFile.name} — {csvData.length} campaigns detected</span>
            </div>
          ) : (
            <div className="file-prompt">
              <span className="upload-icon">⬆️</span>
              <span>Click to upload CSV</span>
            </div>
          )}
        </div>
      </div>

      {preview.length > 0 && (
        <div className="preview-table-wrap">
          <div className="preview-label">📊 Detected Campaigns Preview</div>
          <div className="preview-table">
            <table>
              <thead>
                <tr>
                  <th>Campaign</th><th>Emails</th><th>Open %</th><th>Reply %</th><th>Pos. Replies</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((c, i) => (
                  <tr key={i}>
                    <td>{c.name.length > 35 ? c.name.slice(0, 35) + '...' : c.name}</td>
                    <td>{c.emails ?? '—'}</td>
                    <td className={c.openRate !== null ? (c.openRate < 40 ? 'red' : c.openRate > 60 ? 'green' : 'yellow') : ''}>
                      {c.openRate !== null ? c.openRate + '%' : '—'}
                    </td>
                    <td className={c.replyRate !== null ? (c.replyRate < 3 ? 'red' : c.replyRate > 8 ? 'green' : 'yellow') : ''}>
                      {c.replyRate !== null ? c.replyRate + '%' : '—'}
                    </td>
                    <td>{c.positiveReply ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="benchmark-row">
            <span>Benchmarks:</span>
            <span className="bm green">Open: 40–60%</span>
            <span className="bm yellow">Reply: 3–8%</span>
            <span className="bm accent">Positive: 1–3%</span>
          </div>
        </div>
      )}

      {status === 'loading' && (
        <div className="progress-box">
          <div className="progress-label">⚡ Analysing campaigns & generating report...</div>
          <div className="progress-bar"><div className="progress-fill indeterminate" /></div>
        </div>
      )}

      {error && <div className="error-msg">⚠️ {error}</div>}

      <button
        className="generate-btn"
        onClick={handleGenerate}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <><span className="spinner" /> Generating Report...</>
        ) : status === 'done' ? (
          '✅ Downloaded! Analyse Another'
        ) : (
          '⚡ Generate Analytics Report'
        )}
      </button>
    </div>
  );
}
