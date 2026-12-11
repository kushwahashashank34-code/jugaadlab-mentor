import React from 'react';
import { Cpu, Download, MessageSquare, Plus, Settings, Trash2, Wrench } from 'lucide-react';
import { ProjectThread } from '../types';

interface Props {
  collapsed: boolean;
  threads: ProjectThread[];
  activeThreadId: string;
  ownedCount: number;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  onOpenParts: () => void;
  onOpenSettings: () => void;
  onExportHistoryJson: () => void;
}

export const Sidebar: React.FC<Props> = ({
  collapsed,
  threads,
  activeThreadId,
  ownedCount,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onOpenParts,
  onOpenSettings,
  onExportHistoryJson,
}) => {
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="brand">
          <div className="brand-badge">
            <Wrench size={16} />
          </div>
          <span>JugaadLab Mentor</span>
        </div>
      </div>

      <div className="sidebar-actions">
        <button type="button" className="btn-new-chat" onClick={onNewThread}>
          <Plus size={15} /> New Project Idea
        </button>
      </div>

      <div className="sidebar-section-label">Saved Project History</div>
      <div className="thread-list">
        {threads.map((t) => (
          <div
            key={t.id}
            className={`thread-item ${t.id === activeThreadId ? 'active' : ''}`}
            onClick={() => onSelectThread(t.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSelectThread(t.id);
            }}
          >
            <MessageSquare size={14} style={{ flexShrink: 0 }} />
            <span className="thread-title">{t.title}</span>
            {threads.length > 1 && (
              <button
                type="button"
                className="thread-delete"
                title="Delete project thread"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteThread(t.id);
                }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <button type="button" className="parts-summary-btn" onClick={onOpenParts}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Cpu size={14} color="var(--accent)" /> My Lab Parts
          </span>
          <span className="badge addon">{ownedCount} owned</span>
        </button>

        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="pill-btn" style={{ flex: 1, justifyContent: 'center' }} onClick={onOpenSettings}>
            <Settings size={14} /> AI &amp; Language
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Backup all chats as JSON"
            onClick={onExportHistoryJson}
          >
            <Download size={14} />
          </button>
        </div>

        <div style={{ fontSize: 11, color: 'var(--text-soft)', textAlign: 'center', paddingTop: 2 }}>
          Made by <strong style={{ color: 'var(--text-muted)' }}>Shashank Kumar Kushwaha</strong>
        </div>
      </div>
    </aside>
  );
};
