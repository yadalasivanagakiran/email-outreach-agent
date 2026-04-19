import React, { useState } from 'react';
import mammoth from 'mammoth';
import { callClaude } from '../utils/api';
import { generateSQLDoc } from '../utils/docGenerator';

const DB_HEADERS = `
LINKEDIN_URL_PER, RBID_ORG, DOMAIN_ORG, COMPANY_NAME_ORG, LINKEDIN_URL_ORG,
ABOUT_US_ORG, SPECIALTIES_ORG, CITY_ORG, STATE_NAME_ORG, COUNTRY_NAME_ORG,
COUNTRY_CODE_ORG, LOCATION_COUNT_ORG, HEADQUARTERS_COUNTRY_NAME_ORG,
TOTAL_FUNDING_AMOUNT_ORG, LAST_FUNDING_AMOUNT_ORG, LAST_FUNDING_DATE_ORG,
LAST_FUNDING_TYPE_ORG, LEAD_INVESTORS_ORG, FUNDING_ROUND_NUMBER_OF_INVESTORS_ORG,
REVENUE_RANGE_ORG, REVENUE_MIN, REVENUE_MAX, EMPLOYEE_COUNT_RANGE_ORG,
EMPLOYEE_PROFILES_ON_LINKEDIN_ORG, FOUNDED_ORG, INDUSTRY_LINKEDIN_ORG,
INDUSTRY_NAICS_CODE_ORG, INDUSTRY_NAICS_DESCRIPTION_ORG, INDUSTRY_SIC_CODE_ORG,
INDUSTRY_SIC_DESCRIPTION_ORG, MARTECH_CATEGORIES_ORG, EMAIL_HOSTING_TECH_ORG,
EMAIL_SECURITY_TECH_ORG, DEVELOPMENT_TECH_ORG, E_COMMERCE_PLATFORM_TECH_ORG,
MARKETING_AUTOMATION_TECH_ORG, ANALYTICS_TECH_ORG, ABM_TECH_ORG,
APPLICATION_SECURITY_TECH_ORG, SALES_AUTOMATION_TECH_ORG, CONVERSATION_INTELLIGENCE_TECH_ORG,
CLOUD_PROVIDER_TECH_ORG, CLOUD_SECURITY_TECH_ORG, CMS_TECH_ORG, CRM_TECH_ORG,
ERP_TECH_ORG, IT_OPEN_ROLES_COUNT_ORG, MARKETING_OPEN_ROLES_COUNT_ORG,
NETWORK_INFRASTRUCTURE_OPEN_ROLES_COUNT_ORG, OPERATIONS_OPEN_ROLES_COUNT_ORG,
SALES_OPEN_ROLES_COUNT_ORG, SECURITY_OPEN_ROLES_COUNT_ORG, RBID_PER, ABOUT_ME_PER,
EDUCATION_PER, LINKEDIN_HEADLINE_PER, FIRST_NAME_PER, LAST_NAME_PER, EMAIL_ADDRESS_PER,
CELLPHONE_PER, DIRECT_PHONE_PER, JOB_TITLE_PER, JOB_LEVEL_PER, JOB_FUNCTION_PER,
PERSONA_PER, COUNTRY_NAME_PER, STATE_NAME_PER, CITY_PER, UPDATED_AT_PER,
COUNTRY_CODE_PER, COMBINED_TECH_ARRAY_ORG, COMBINED_TECH_STRING_ORG, FULL_NAME_PER,
STATE_CODE_ORG, STATE_CODE_PER, WEBSITE_ORG, EMAIL_STATUS_PER, IS_HIRING
`;

const VALID_VALUES = `
EMPLOYEE_COUNT_RANGE_ORG valid values: "Self-employed", "1 to 10", "11 to 50", "51 to 200", "201 to 500", "501 to 1000", "1001 to 5000", "5001 to 10000", "10001+"
REVENUE_RANGE_ORG valid values: "$0 to <$1M", "$1M to <$10M", "$10M to <$50M", "$50M to <$100M", "$100M to <$1B", "$1B+"
JOB_LEVEL_PER valid values: "C-Team", "VP", "Director", "Manager", "Individual Contributor", "Entry"
COUNTRY_CODE_ORG common values: "US", "CA", "GB", "AU", "IN", "DE", "FR", "SG", "NL", "SE"
LAST_FUNDING_TYPE_ORG values: "Seed", "Series A", "Series B", "Series C", "Series D+", "IPO", "Private Equity", "Venture", "Angel"
`;

const SYSTEM_PROMPT = `You are an expert SQL query builder for a leads database called "default.new_combined_data".

Available headers: ${DB_HEADERS}
Valid field values: ${VALID_VALUES}

Your job:
1. Read the ICP (Ideal Customer Profile) provided
2. Extract ONLY the filters explicitly mentioned — do not add extra filters
3. Map natural language to exact DB column names and valid values
4. Build a SQL query exactly following this format:

SELECT DISTINCT
    r.RBID_PER,
    r.FIRST_NAME_PER,
    r.LAST_NAME_PER,
    r.EMAIL_ADDRESS_PER,
    r.CELLPHONE_PER,
    r.COMPANY_NAME_ORG,
    r.DOMAIN_ORG,
    r.COUNTRY_CODE_ORG,
    r.REVENUE_RANGE_ORG,
    r.LINKEDIN_URL_PER,
    r.INDUSTRY_LINKEDIN_ORG,
    r.JOB_FUNCTION_PER,
    r.JOB_LEVEL_PER,
    r.PERSONA_PER,
    r.EMPLOYEE_COUNT_RANGE_ORG,
    r.LINKEDIN_URL_ORG,
    r.ABOUT_ME_PER,
    r.JOB_TITLE_PER
FROM default.new_combined_data r
WHERE [only filters from ICP]

5. Return a JSON object ONLY (no markdown, no explanation outside JSON):
{
  "sql": "full SQL query here",
  "headersExplanation": [
    {"header": "COLUMN_NAME", "reason": "why this column was used"}
  ],
  "flagged": [
    {"field": "field name", "note": "what was ambiguous and what assumption was made"}
  ]
}

If no values are ambiguous, return "flagged" as empty array [].
Always try to map natural language to the closest valid DB value.`;

export default function Job1({ apiKey, onHistoryAdd }) {
  const [inputMode, setInputMode] = useState('text');
  const [icpText, setIcpText] = useState('');
  const [fileName, setFileName] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    setIcpText(result.value);
    setInputMode('text');
  };

  const handleGenerate = async () => {
    if (!icpText.trim()) return setError('Please provide ICP content.');
    if (!apiKey.trim()) return setError('Please enter your Anthropic API key at the top.');
    setError('');
    setStatus('loading');
    try {
      const raw = await callClaude(apiKey, SYSTEM_PROMPT, `Here is the ICP data:\n\n${icpText}`, 3000);
      const cleaned = raw.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      await generateSQLDoc(parsed);
      onHistoryAdd({
        job: 'Job 1 — SQL Generator',
        inputs: { icpPreview: icpText.slice(0, 120) + '...' },
        outputLabel: 'SQL_Query_ICP.docx'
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
        <div className="job-badge">JOB 1</div>
        <h2>SQL Query Generator from ICPs</h2>
        <p>Paste your ICP details or upload a Word doc — the agent extracts only the mentioned filters and builds a precise SQL query.</p>
      </div>

      <div className="input-toggle">
        <button
          className={`toggle-btn ${inputMode === 'text' ? 'active' : ''}`}
          onClick={() => setInputMode('text')}
        >✏️ Paste Text</button>
        <button
          className={`toggle-btn ${inputMode === 'file' ? 'active' : ''}`}
          onClick={() => setInputMode('file')}
        >📄 Upload Word Doc</button>
      </div>

      {inputMode === 'text' ? (
        <div className="field-group">
          <label>ICP Description</label>
          <textarea
            placeholder="Paste your ICP here — include industries, job titles, employee count, revenue, location, tech stack, etc. Only the filters you mention will be used."
            value={icpText}
            onChange={e => setIcpText(e.target.value)}
            rows={12}
          />
          <span className="field-hint">Only the filters you explicitly mention will be included in the SQL query.</span>
        </div>
      ) : (
        <div className="field-group">
          <label>Upload Word Doc (.docx)</label>
          <div className="file-upload-area" onClick={() => document.getElementById('job1-file').click()}>
            <input
              id="job1-file"
              type="file"
              accept=".docx"
              style={{ display: 'none' }}
              onChange={handleFileUpload}
            />
            {fileName ? (
              <div className="file-loaded">
                <span className="file-icon">📄</span>
                <span>{fileName} — loaded successfully</span>
              </div>
            ) : (
              <div className="file-prompt">
                <span className="upload-icon">⬆️</span>
                <span>Click to upload .docx file</span>
              </div>
            )}
          </div>
          {icpText && (
            <div className="preview-box">
              <strong>Extracted Text Preview:</strong>
              <p>{icpText.slice(0, 300)}...</p>
            </div>
          )}
        </div>
      )}

      {error && <div className="error-msg">⚠️ {error}</div>}

      <button
        className="generate-btn"
        onClick={handleGenerate}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <><span className="spinner" /> Generating SQL Query...</>
        ) : status === 'done' ? (
          '✅ Downloaded! Generate Another'
        ) : (
          '⚡ Generate SQL Query & Download Doc'
        )}
      </button>
    </div>
  );
}
