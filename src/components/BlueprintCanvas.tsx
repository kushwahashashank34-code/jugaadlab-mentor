import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  FileDown,
  GitBranch,
  Globe,
  Layers,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { isComponentOwned } from '../engine/mentorEngine';
import { ProjectBlueprint } from '../types';
import { exportProjectGuidePdf } from '../utils/pdfExport';
import { WiringDiagram } from './WiringDiagram';

export type CanvasTab = 'brief' | 'parts' | 'diagram' | 'code';

interface Props {
  blueprint: ProjectBlueprint;
  ownedPartIds: string[];
  activeTab: CanvasTab;
  onTabChange: (tab: CanvasTab) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onOpenPartsModal: () => void;
}

export const BlueprintCanvas: React.FC<Props> = ({
  blueprint,
  ownedPartIds,
  activeTab,
  onTabChange,
  onClose,
  onNotify,
  onOpenPartsModal,
}) => {
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [blueprint.title]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(blueprint.code);
      setCopied(true);
      onNotify('Code copied to clipboard!');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Copy blocked — select and copy code manually.');
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await exportProjectGuidePdf(blueprint, ownedPartIds);
      onNotify('PDF Engineering Guide downloaded!');
    } catch {
      onNotify('PDF export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const missingCount = blueprint.components.filter(
    (c) => c.category === 'core' && !isComponentOwned(c.name, ownedPartIds)
  ).length;

  return (
    <aside className="canvas-pane">
      <div className="canvas-header">
        <div className="canvas-tabs" role="tablist">
          <button
            type="button"
            className={`canvas-tab ${activeTab === 'parts' ? 'active' : ''}`}
            onClick={() => onTabChange('parts')}
          >
            <Cpu size={13} /> Parts
            {missingCount > 0 && <span className="badge missing">{missingCount}</span>}
          </button>
          <button
            type="button"
            className={`canvas-tab ${activeTab === 'diagram' ? 'active' : ''}`}
            onClick={() => onTabChange('diagram')}
          >
            <GitBranch size={13} /> Diagram
          </button>
          <button
            type="button"
            className={`canvas-tab ${activeTab === 'code' ? 'active' : ''}`}
            onClick={() => onTabChange('code')}
          >
            <Code2 size={13} /> Code
          </button>
          <button
            type="button"
            className={`canvas-tab ${activeTab === 'brief' ? 'active' : ''}`}
            onClick={() => onTabChange('brief')}
          >
            <BookOpen size={13} /> Viva
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="pill-btn emerald"
            onClick={handleExportPdf}
            disabled={exporting}
          >
            <FileDown size={13} /> {exporting ? 'PDF...' : 'PDF'}
          </button>
          <button type="button" className="icon-btn" title="Close panel" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="canvas-body">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>{blueprint.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>{blueprint.tagline}</div>
            </div>
            <span className="badge addon" style={{ flexShrink: 0 }}>{blueprint.estimatedTime}</span>
          </div>
        </div>

        {activeTab === 'parts' && (
          <>
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div className="card-title" style={{ margin: 0 }}>
                  <Cpu size={15} color="#1d4ed8" /> Components (Have vs Missing)
                </div>
                <button type="button" className="pill-btn" onClick={onOpenPartsModal}>
                  Edit My Kit
                </button>
              </div>
              <div className="parts-grid">
                {blueprint.components.map((comp) => {
                  const owned = isComponentOwned(comp.name, ownedPartIds);
                  return (
                    <div key={comp.id} className="part-row">
                      <div>
                        <div className="part-name">
                          {comp.name}{' '}
                          <span style={{ fontWeight: 500, color: 'var(--text-soft)', fontSize: 12 }}>
                            ({comp.qty}) {comp.estimatedCostInr ? `· ${comp.estimatedCostInr}` : ''}
                          </span>
                        </div>
                        <div className="part-purpose">{comp.purpose}</div>
                      </div>
                      <span className={`badge ${comp.category === 'addon' ? 'addon' : owned ? 'owned' : 'missing'}`}>
                        {comp.category === 'addon' ? 'Add-on' : owned ? 'Have' : 'Missing'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card warning">
              <div className="card-title">
                <Wrench size={15} color="#b45309" /> Missing Part? Smart Jugaad Substitutes
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {blueprint.substitutes.map((sub, i) => (
                  <div
                    key={i}
                    style={{
                      background: 'rgba(255,255,255,0.8)',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid #fde68a',
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600 }}>
                      Missing <span style={{ color: 'var(--rose)' }}>{sub.missingPart}</span> → Use{' '}
                      <span style={{ color: 'var(--emerald)' }}>{sub.useInstead}</span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.5 }}>
                      {sub.howToAdapt}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card danger">
              <div className="card-title">
                <ShieldAlert size={15} color="#be123c" /> Magic-Smoke &amp; Burnout Guard
              </div>
              <ul className="list-clean">
                {blueprint.safetyWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </>
        )}

        {activeTab === 'diagram' && (
          <WiringDiagram
            title={blueprint.title}
            modules={blueprint.diagramModules}
            wiring={blueprint.wiring}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'code' && (
          <>
            <div className="code-block-wrap">
              <div className="code-header">
                <span>{blueprint.codeLanguage.toUpperCase()} — Non-Blocking Code</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  style={{
                    background: 'rgba(255,255,255,0.12)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 6,
                    padding: '4px 10px',
                    fontSize: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="code-pre">
                <code>{blueprint.code}</code>
              </pre>
            </div>

            <div className="card">
              <div className="card-title">
                <Sparkles size={15} color="#1d4ed8" /> Setup Steps
              </div>
              <ol className="list-clean">
                {blueprint.setupSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="card success">
              <div className="card-title">
                <AlertTriangle size={15} color="#047857" /> Make It Faster &amp; Reliable
              </div>
              <ul className="list-clean">
                {blueprint.optimizationTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            <div className="card">
              <div className="card-title">
                <Layers size={15} color="#1d4ed8" /> Upgrade Roadmap (v1 → v3)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {blueprint.upgrades.map((u, i) => (
                  <div key={i} className="part-row">
                    <div>
                      <div className="part-name">
                        {u.level}: {u.title}
                      </div>
                      <div className="part-purpose">{u.details}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'brief' && (
          <>
            <div className="card">
              <div className="card-title">
                <BookOpen size={15} color="#1d4ed8" /> 30-Second Viva / Exhibition Brief
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65, color: 'var(--text-muted)' }}>
                {blueprint.projectBrief}
              </p>
            </div>

            <div className="card">
              <div className="card-title">
                <Database size={15} color="#047857" /> Where Data Lives
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: 'var(--text-muted)' }}>
                {blueprint.dataStorage}
              </p>
            </div>

            <div className="card">
              <div className="card-title">
                <Globe size={15} color="#1d4ed8" /> Real-Life Uses
              </div>
              <ul className="list-clean">
                {blueprint.realLifeUses.map((use, i) => (
                  <li key={i}>{use}</li>
                ))}
              </ul>
            </div>

            <div className="card">
              <div className="card-title">Top Judge Viva Q&amp;A</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {blueprint.vivaQA.map((qa, i) => (
                  <div key={i}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>Q: {qa.question}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.5 }}>
                      A: {qa.answer}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
