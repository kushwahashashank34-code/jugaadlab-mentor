import React from 'react';
import { CheckSquare, Square, X } from 'lucide-react';
import { COMMON_LAB_PARTS } from '../data/partsCatalog';
import { AIProvider, AISettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AISettings;
  onChange: (next: AISettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, settings, onChange, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>AI Connection &amp; Language</h2>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="field-group">
          <label className="field-label">Mentor Language</label>
          <select
            className="field-select"
            value={settings.language}
            onChange={(e) => onChange({ ...settings, language: e.target.value as AISettings['language'] })}
          >
            <option value="hinglish">Hinglish (Friendly Hindi + English)</option>
            <option value="english">English (Clear &amp; Encouraging)</option>
          </select>
        </div>

        <div className="field-group">
          <label className="field-label">Brain / Internet AI Mode</label>
          <select
            className="field-select"
            value={settings.provider}
            onChange={(e) => onChange({ ...settings, provider: e.target.value as AIProvider })}
          >
            <option value="proxy">JugaadLab Cloud AI (Fast Online AI, Zero Key Needed)</option>
            <option value="offline">Built-in Engineering Mentor (Works Offline, Zero Key)</option>
            <option value="gemini">Google Gemini API (Use Your Own Key)</option>
            <option value="groq">Groq API (Use Your Own Key)</option>
            <option value="openai">OpenAI / OpenRouter Compatible (Use Your Own Key)</option>
            <option value="custom">Custom Endpoint (Ollama / School Proxy)</option>
          </select>
        </div>

        {settings.provider === 'proxy' && (
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: '6px 0 0' }}>
            Connects automatically via <code>/api/chat</code> using the site&apos;s server-side AI key (no setup required). Automatically falls back to the Built-in Offline Mentor if offline.
          </p>
        )}

        {settings.provider !== 'offline' && settings.provider !== 'proxy' && (
          <>
            {settings.provider === 'custom' && (
              <div className="field-group">
                <label className="field-label">Custom Chat Completions URL</label>
                <input
                  className="field-input"
                  placeholder="https://your-school-proxy/v1/chat/completions"
                  value={settings.customEndpoint}
                  onChange={(e) => onChange({ ...settings, customEndpoint: e.target.value })}
                />
              </div>
            )}

            <div className="field-group">
              <label className="field-label">API Key (Saved only in your browser localStorage)</label>
              <input
                type="password"
                className="field-input"
                placeholder="Paste your API key..."
                value={settings.apiKey}
                onChange={(e) => onChange({ ...settings, apiKey: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Model Name (Optional)</label>
              <input
                className="field-input"
                placeholder={
                  settings.provider === 'gemini'
                    ? 'gemini-2.0-flash'
                    : settings.provider === 'groq'
                      ? 'llama-3.3-70b-versatile'
                      : 'gpt-4o-mini'
                }
                value={settings.model}
                onChange={(e) => onChange({ ...settings, model: e.target.value })}
              />
            </div>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="pill-btn primary" onClick={onClose}>
            Save &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
};

interface PartsModalProps {
  open: boolean;
  ownedPartIds: string[];
  onTogglePart: (id: string) => void;
  onClose: () => void;
}

export const PartsModal: React.FC<PartsModalProps> = ({ open, ownedPartIds, onTogglePart, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>My School Lab Kit (What I Already Have)</h2>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 0 }}>
          Tick the components you already have. The Engineer Mentor automatically marks what is missing and suggests smart substitutes!
        </p>

        <div className="checklist-grid">
          {COMMON_LAB_PARTS.map((part) => {
            const checked = ownedPartIds.includes(part.id);
            return (
              <div
                key={part.id}
                className={`check-pill ${checked ? 'checked' : ''}`}
                onClick={() => onTogglePart(part.id)}
                role="checkbox"
                aria-checked={checked}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') onTogglePart(part.id);
                }}
              >
                {checked ? <CheckSquare size={15} /> : <Square size={15} />}
                <span>{part.label}</span>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="pill-btn primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
