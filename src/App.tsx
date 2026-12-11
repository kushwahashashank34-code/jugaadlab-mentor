import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Code2,
  Cpu,
  FileDown,
  GitBranch,
  Languages,
  Menu,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { BlueprintCanvas, CanvasTab } from './components/BlueprintCanvas';
import { PartsModal, SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { STARTER_PROJECTS } from './data/partsCatalog';
import { fetchLiveMentorReply, generateOfflineMentorReply } from './engine/mentorEngine';
import { AISettings, ChatMessage, ProjectThread } from './types';
import { exportProjectGuidePdf } from './utils/pdfExport';

const STORAGE_THREADS = 'jugaadlab_threads_v1';
const STORAGE_PARTS = 'jugaadlab_parts_v1';
const STORAGE_SETTINGS = 'jugaadlab_settings_v2';
const LEGACY_STORAGE_SETTINGS = 'jugaadlab_settings_v1';

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Running in restricted sandbox/private mode; keep in-memory state */
  }
}

function createEmptyThread(): ProjectThread {
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Project Idea',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    messages: [],
    blueprint: null,
  };
}

const DEFAULT_SETTINGS: AISettings = {
  provider: 'proxy',
  apiKey: '',
  model: '',
  customEndpoint: '',
  language: 'hinglish',
};

function classifyHeadingTone(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('smoke') || lower.includes('safety') || lower.includes('ghat rahe') || lower.includes('missing')) {
    return 'danger';
  }
  if (lower.includes('jugaad') || lower.includes('substitute') || lower.includes('fast') || lower.includes('real-life') || lower.includes('have')) {
    return 'success';
  }
  if (lower.includes('upgrade') || lower.includes('tip') || lower.includes('data')) {
    return 'warning';
  }
  return '';
}

function renderInlineTokens(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="fmt-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="fmt-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    const isSectionLine =
      /^\*\*[^*]+:\*\*/.test(trimmed) ||
      /^(Tumhare paas jo hain|Jo parts ghat rahe hain|Already in your kit|Missing core parts):/i.test(trimmed);

    if (isSectionLine) {
      const clean = trimmed.replace(/\*\*/g, '');
      const tone = classifyHeadingTone(clean);
      return (
        <span key={i} className="fmt-line">
          <span className={`fmt-heading ${tone}`}>{clean}</span>
        </span>
      );
    }

    if (trimmed.startsWith('✅')) {
      return (
        <span key={i} className="fmt-line fmt-pill-ok">
          {renderInlineTokens(line)}
        </span>
      );
    }

    if (trimmed.startsWith('❌')) {
      return (
        <span key={i} className="fmt-line fmt-pill-miss">
          {renderInlineTokens(line)}
        </span>
      );
    }

    return (
      <span key={i} className="fmt-line">
        {line ? renderInlineTokens(line) : '\u00A0'}
      </span>
    );
  });
}

export const App: React.FC = () => {
  const [threads, setThreads] = useState<ProjectThread[]>(() => {
    try {
      const saved = safeStorageGet(STORAGE_THREADS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      /* ignore corrupt storage */
    }
    return [createEmptyThread()];
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(() => threads[0].id);
  const [ownedPartIds, setOwnedPartIds] = useState<string[]>(() => {
    try {
      const saved = safeStorageGet(STORAGE_PARTS);
      return saved ? JSON.parse(saved) : ['arduino-uno', 'breadboard', 'led-resistor', 'buzzer'];
    } catch {
      return ['arduino-uno', 'breadboard', 'led-resistor', 'buzzer'];
    }
  });

  const [settings, setSettings] = useState<AISettings>(() => {
    try {
      const saved = safeStorageGet(STORAGE_SETTINGS);
      if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      const legacy = safeStorageGet(LEGACY_STORAGE_SETTINGS);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          provider: parsed.provider === 'offline' ? 'proxy' : parsed.provider || 'proxy',
        };
      }
      return DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [canvasTab, setCanvasTab] = useState<CanvasTab>('parts');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [partsOpen, setPartsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];

  useEffect(() => {
    safeStorageSet(STORAGE_THREADS, JSON.stringify(threads));
  }, [threads]);

  useEffect(() => {
    safeStorageSet(STORAGE_PARTS, JSON.stringify(ownedPartIds));
  }, [ownedPartIds]);

  useEffect(() => {
    safeStorageSet(STORAGE_SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const handleTogglePart = (id: string) => {
    setOwnedPartIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const handleNewThread = () => {
    const fresh = createEmptyThread();
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setCanvasOpen(false);
    setSidebarCollapsed(true);
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const filtered = prev.filter((t) => t.id !== id);
      const nextList = filtered.length > 0 ? filtered : [createEmptyThread()];
      if (id === activeThreadId) {
        setActiveThreadId(nextList[0].id);
      }
      return nextList;
    });
    notify('Project thread deleted.');
  };

  const handleExportHistoryJson = () => {
    const blob = new Blob([JSON.stringify({ threads, ownedPartIds }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jugaadlab-projects-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('All project history backed up as JSON!');
  };

  const openCanvasAt = (tab: CanvasTab) => {
    setCanvasTab(tab);
    setCanvasOpen(true);
  };

  const handleQuickPdf = async () => {
    if (!activeThread.blueprint) return;
    try {
      await exportProjectGuidePdf(activeThread.blueprint, ownedPartIds);
      notify('PDF Engineering Guide downloaded!');
    } catch {
      notify('PDF download blocked here — open in browser if needed.');
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `m_${Date.now()}_u`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    const threadSnapshot: ProjectThread = {
      ...activeThread,
      messages: [...activeThread.messages, userMsg],
      updatedAt: Date.now(),
    };

    setThreads((prev) => prev.map((t) => (t.id === activeThread.id ? threadSnapshot : t)));
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const useLive =
        settings.provider === 'proxy' ||
        (settings.provider !== 'offline' && settings.apiKey.trim().length > 0);
      const response = useLive
        ? await fetchLiveMentorReply(settings, threadSnapshot, text, ownedPartIds)
        : generateOfflineMentorReply(threadSnapshot, text, ownedPartIds, settings.language);

      const botMsg: ChatMessage = {
        id: `m_${Date.now()}_a`,
        role: 'assistant',
        content: response.reply,
        timestamp: Date.now(),
        modeLabel: response.modeLabel,
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                title:
                  t.messages.length <= 1
                    ? response.blueprint?.title || text.slice(0, 42)
                    : t.title,
                messages: [...threadSnapshot.messages, botMsg],
                blueprint: response.blueprint,
                updatedAt: Date.now(),
              }
            : t
        )
      );
    } catch (err) {
      const fallback = generateOfflineMentorReply(threadSnapshot, text, ownedPartIds, settings.language);
      const errMsg = err instanceof Error ? err.message : 'Network error';
      const botMsg: ChatMessage = {
        id: `m_${Date.now()}_a`,
        role: 'assistant',
        content: `*(Online AI unavailable: ${errMsg} — using Built-in Engineer)*\n\n${fallback.reply}`,
        timestamp: Date.now(),
        modeLabel: 'Built-in Fallback',
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                title:
                  t.messages.length <= 1
                    ? fallback.blueprint?.title || text.slice(0, 42)
                    : t.title,
                messages: [...threadSnapshot.messages, botMsg],
                blueprint: fallback.blueprint,
                updatedAt: Date.now(),
              }
            : t
        )
      );
      notify('Online AI unreachable — used Built-in Engineer.');
    } finally {
      setSending(false);
    }
  };

  const hasBlueprint = Boolean(activeThread.blueprint);
  const isLiveConfigured =
    settings.provider === 'proxy' ||
    (settings.provider !== 'offline' && settings.apiKey.trim().length > 0);

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={sidebarCollapsed}
        threads={threads}
        activeThreadId={activeThread.id}
        ownedCount={ownedPartIds.length}
        onSelectThread={(id) => {
          setActiveThreadId(id);
          setSidebarCollapsed(true);
        }}
        onNewThread={handleNewThread}
        onDeleteThread={handleDeleteThread}
        onOpenParts={() => {
          setSidebarCollapsed(true);
          setPartsOpen(true);
        }}
        onOpenSettings={() => {
          setSidebarCollapsed(true);
          setSettingsOpen(true);
        }}
        onExportHistoryJson={handleExportHistoryJson}
      />

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn"
              title="Menu & History"
              onClick={() => setSidebarCollapsed((c) => !c)}
            >
              <Menu size={17} />
            </button>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)', letterSpacing: '-0.02em' }}>
              JugaadLab
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="pill-btn"
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  language: s.language === 'hinglish' ? 'english' : 'hinglish',
                }))
              }
            >
              <Languages size={13} /> {settings.language === 'hinglish' ? 'Hinglish' : 'English'}
            </button>

            <button type="button" className="pill-btn" onClick={() => setSettingsOpen(true)}>
              <span className={`status-dot ${isLiveConfigured ? '' : 'offline'}`} />
              {settings.provider === 'proxy'
                ? 'Cloud AI'
                : isLiveConfigured
                  ? settings.provider.toUpperCase()
                  : 'Offline Mode'}
            </button>
          </div>
        </header>

        <div className="workspace-split">
          <section className="chat-pane">
            <div className="chat-scroll">
              <div className="chat-inner">
                {activeThread.messages.length === 0 ? (
                  <div className="empty-welcome">
                    <div
                      className="brand-badge"
                      style={{ width: 44, height: 44, margin: '0 auto', borderRadius: 13 }}
                    >
                      <Wrench size={20} />
                    </div>
                    <h1>
                      {settings.language === 'hinglish'
                        ? 'Aaj kaunsa project banana hai?'
                        : 'What are we building today?'}
                    </h1>
                    <p>
                      {settings.language === 'hinglish'
                        ? 'Bilkul ChatGPT/Gemini ki tarah normal message likho. Main missing parts, jugaad substitutes, diagram, fast code, upgrades aur PDF guide dunga.'
                        : 'Just type normally like ChatGPT or Gemini. I will break down missing parts, substitutes, wiring diagrams, code, upgrades, and PDF export.'}
                    </p>

                    <div className="starter-grid">
                      {STARTER_PROJECTS.map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          className="starter-card"
                          onClick={() => sendMessage(sp.prompt)}
                        >
                          <div className="starter-card-title">
                            <Sparkles size={14} color="#2563eb" /> {sp.title}
                          </div>
                          <div className="starter-card-sub">{sp.subtitle}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  activeThread.messages.map((msg, idx) => {
                    const isLastAssistant =
                      msg.role === 'assistant' && idx === activeThread.messages.length - 1;
                    return (
                      <div key={msg.id} className={`msg-row ${msg.role}`}>
                        {msg.role === 'assistant' && (
                          <div className="msg-avatar">
                            <Wrench size={14} />
                          </div>
                        )}
                        <div className={msg.role === 'assistant' ? 'msg-content-col' : undefined}>
                          <div className="msg-bubble">
                            {msg.role === 'assistant' ? renderFormattedText(msg.content) : msg.content}
                          </div>

                          {isLastAssistant && hasBlueprint && (
                            <div className="reply-actions">
                              <button
                                type="button"
                                className="action-pill"
                                onClick={() => openCanvasAt('parts')}
                              >
                                <Cpu size={13} color="#1d4ed8" /> Parts &amp; Jugaad
                              </button>
                              <button
                                type="button"
                                className="action-pill"
                                onClick={() => openCanvasAt('diagram')}
                              >
                                <GitBranch size={13} color="#047857" /> Diagram
                              </button>
                              <button
                                type="button"
                                className="action-pill"
                                onClick={() => openCanvasAt('code')}
                              >
                                <Code2 size={13} color="#b45309" /> Code &amp; Upgrades
                              </button>
                              <button
                                type="button"
                                className="action-pill"
                                onClick={() => openCanvasAt('brief')}
                              >
                                <BookOpen size={13} color="#1d4ed8" /> Viva Brief
                              </button>
                              <button
                                type="button"
                                className="action-pill pdf"
                                onClick={handleQuickPdf}
                              >
                                <FileDown size={13} /> PDF
                              </button>
                            </div>
                          )}

                          {msg.modeLabel && <div className="msg-meta">{msg.modeLabel}</div>}
                        </div>
                      </div>
                    );
                  })
                )}
                {sending && (
                  <div className="msg-row assistant">
                    <div className="msg-avatar">
                      <Wrench size={14} />
                    </div>
                    <div className="msg-content-col">
                      <div className="msg-bubble typing-bubble">
                        <span className="typing-dots" aria-label="Thinking">
                          <span />
                          <span />
                          <span />
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </div>

            <div className="composer-dock">
              <div className="composer-inner">
                {hasBlueprint && (
                  <div className="quick-chips">
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() =>
                        sendMessage(
                          settings.language === 'hinglish'
                            ? 'Kya parts ghat rahe hain aur unka jugaad substitute kya hai?'
                            : 'What parts are missing and what are the substitutes?'
                        )
                      }
                    >
                      Missing parts &amp; jugaad?
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() =>
                        sendMessage(
                          settings.language === 'hinglish'
                            ? 'Wiring, setup aur code ko fast kaise karein?'
                            : 'Explain wiring, setup, and how to make the code faster.'
                        )
                      }
                    >
                      Wiring &amp; fast code
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => setPartsOpen(true)}
                    >
                      My Lab Kit ({ownedPartIds.length})
                    </button>
                  </div>
                )}

                <div className="composer-box">
                  <textarea
                    className="composer-textarea"
                    rows={1}
                    placeholder={
                      settings.language === 'hinglish'
                        ? 'Apna project idea ya sawal likho...'
                        : 'Ask about any tech project...'
                    }
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="send-btn"
                    disabled={!input.trim() || sending}
                    onClick={() => sendMessage()}
                    title="Send"
                  >
                    <ArrowUp size={17} />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {canvasOpen && activeThread.blueprint && (
            <BlueprintCanvas
              blueprint={activeThread.blueprint}
              ownedPartIds={ownedPartIds}
              activeTab={canvasTab}
              onTabChange={setCanvasTab}
              onClose={() => setCanvasOpen(false)}
              onNotify={notify}
              onOpenPartsModal={() => setPartsOpen(true)}
            />
          )}
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <PartsModal
        open={partsOpen}
        ownedPartIds={ownedPartIds}
        onTogglePart={handleTogglePart}
        onClose={() => setPartsOpen(false)}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

export default App;
