import React, { useState } from 'react';
import Job1 from './components/Job1';
import Job2 from './components/Job2';
import Job3 from './components/Job3';
import Job4 from './components/Job4';
import HistoryPanel from './components/HistoryPanel';
import './App.css';

const JOBS = [
  { id: 'job1', label: 'SQL Query from ICPs', icon: '🗄️', desc: 'Generate SQL from ICP filters' },
  { id: 'job2', label: 'Lead Verification & Rating', icon: '⭐', desc: 'Rate and clean your leads' },
  { id: 'job3', label: 'Scripts Design', icon: '✉️', desc: 'Write 3-step email sequences' },
  { id: 'job4', label: 'Analytics Analysis & Report', icon: '📊', desc: 'Analyse campaign performance' },
];

export default function App() {
  const [apiKey, setApiKey] = useState('');
  const [apiKeyVisible, setApiKeyVisible] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);

  const addHistory = (item) => {
    setHistory(prev => [...prev, {
      ...item,
      timestamp: new Date().toLocaleString('en-US', {
        month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      })
    }]);
  };

  const handleSelectJob = (jobId) => {
    setSelectedJob(jobId);
    setShowHistory(false);
  };

  const handleBack = () => {
    setSelectedJob(null);
    setShowHistory(false);
  };

  const renderJob = () => {
    const props = { apiKey, onHistoryAdd: addHistory };
    switch (selectedJob) {
      case 'job1': return <Job1 {...props} />;
      case 'job2': return <Job2 {...props} />;
      case 'job3': return <Job3 {...props} />;
      case 'job4': return <Job4 {...props} />;
      default: return null;
    }
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <div className="header-left">
          <div className="logo">
            <span className="logo-icon">⚡</span>
            <div>
              <div className="logo-title">Outreach Intelligence</div>
              <div className="logo-sub">Email Campaign Agent</div>
            </div>
          </div>
        </div>

        <div className="header-center">
          {(selectedJob || showHistory) && (
            <button className="back-btn" onClick={handleBack}>
              ← Back to Dashboard
            </button>
          )}
        </div>

        <div className="header-right">
          <button
            className={`history-btn ${showHistory ? 'active' : ''}`}
            onClick={() => { setShowHistory(true); setSelectedJob(null); }}
          >
            📋 History {history.length > 0 && <span className="badge">{history.length}</span>}
          </button>
        </div>
      </header>

      {/* API Key Bar */}
      <div className="apikey-bar">
        <div className="apikey-inner">
          <span className="apikey-label">🔑 Anthropic API Key</span>
          <div className="apikey-input-wrap">
            <input
              type={apiKeyVisible ? 'text' : 'password'}
              placeholder="sk-ant-..."
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              className="apikey-input"
            />
            <button className="apikey-toggle" onClick={() => setApiKeyVisible(v => !v)}>
              {apiKeyVisible ? '🙈' : '👁️'}
            </button>
          </div>
          {apiKey && <span className="apikey-status">✅ Key entered — persists across all jobs</span>}
        </div>
      </div>

      {/* Main Content */}
      <main className="app-main">
        {!selectedJob && !showHistory && (
          <div className="dashboard">
            <div className="dashboard-hero">
              <h1>What would you like to do?</h1>
              <p>Select a job below to get started. Each job runs independently.</p>
            </div>

            <div className="job-grid">
              {JOBS.map((job, idx) => (
                <button
                  key={job.id}
                  className="job-card"
                  onClick={() => handleSelectJob(job.id)}
                >
                  <div className="job-card-number">0{idx + 1}</div>
                  <div className="job-card-icon">{job.icon}</div>
                  <div className="job-card-content">
                    <div className="job-card-title">{job.label}</div>
                    <div className="job-card-desc">{job.desc}</div>
                  </div>
                  <div className="job-card-arrow">→</div>
                </button>
              ))}
            </div>

            {history.length > 0 && (
              <div className="recent-strip">
                <div className="recent-label">Recent activity</div>
                <div className="recent-items">
                  {[...history].reverse().slice(0, 3).map((h, i) => (
                    <div key={i} className="recent-item">
                      <span>{h.job}</span>
                      <span className="recent-time">{h.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {selectedJob && (
          <div className="job-view">
            {renderJob()}
          </div>
        )}

        {showHistory && (
          <div className="history-view">
            <div className="history-header">
              <h2>📋 Task History</h2>
              <p>All jobs run in this session — outputs are re-downloadable by re-running the job.</p>
            </div>
            <HistoryPanel history={history} />
          </div>
        )}
      </main>
    </div>
  );
}
