import React from 'react';

const JOB_ICONS = {
  'Job 1': '🗄️',
  'Job 2': '⭐',
  'Job 3': '✉️',
  'Job 4': '📊',
};

export default function HistoryPanel({ history }) {
  if (!history.length) {
    return (
      <div className="history-empty">
        <span>📋</span>
        <p>No tasks run yet. Your history will appear here.</p>
      </div>
    );
  }

  return (
    <div className="history-list">
      {[...history].reverse().map((item, i) => {
        const icon = Object.entries(JOB_ICONS).find(([k]) => item.job.includes(k))?.[1] || '📄';
        return (
          <div key={i} className="history-item">
            <div className="history-icon">{icon}</div>
            <div className="history-info">
              <div className="history-job">{item.job}</div>
              <div className="history-time">{item.timestamp}</div>
              <div className="history-inputs">
                {Object.entries(item.inputs).map(([k, v]) => (
                  <span key={k} className="history-tag">
                    {k}: {typeof v === 'object' ? JSON.stringify(v) : String(v).slice(0, 60)}
                  </span>
                ))}
              </div>
            </div>
            <div className="history-output">
              <span className="output-file">📎 {item.outputLabel}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
