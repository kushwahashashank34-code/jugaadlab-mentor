import React from 'react';
import { Download } from 'lucide-react';
import { DiagramModule, WiringConnection } from '../types';

interface Props {
  title: string;
  modules: DiagramModule[];
  wiring: WiringConnection[];
  onNotify: (msg: string) => void;
}

const ROLE_COLORS: Record<DiagramModule['role'], { fill: string; stroke: string; label: string }> = {
  input: { fill: '#eff6ff', stroke: '#2563eb', label: 'INPUT / SENSOR' },
  mcu: { fill: '#ecfdf5', stroke: '#059669', label: 'CONTROLLER' },
  output: { fill: '#fffbeb', stroke: '#d97706', label: 'OUTPUT / ACTUATOR' },
  power: { fill: '#fff1f2', stroke: '#e11d48', label: 'POWER / STORAGE' },
};

const WIRE_HEX: Record<WiringConnection['wireColor'], string> = {
  red: '#dc2626',
  black: '#334155',
  blue: '#2563eb',
  green: '#059669',
  amber: '#d97706',
};

export function svgToPngDataUrl(svgEl: SVGSVGElement): Promise<string> {
  return new Promise((resolve, reject) => {
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1360;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export const WiringDiagram: React.FC<Props> = ({ title, modules, wiring, onNotify }) => {
  const inputs = modules.filter((m) => m.role === 'input');
  const mcu = modules.find((m) => m.role === 'mcu') || modules[0];
  const outputs = modules.filter((m) => m.role === 'output');
  const power = modules.find((m) => m.role === 'power');

  const handleDownloadPng = async () => {
    const svg = document.getElementById('project-wiring-svg') as SVGSVGElement | null;
    if (!svg) return;
    try {
      const dataUrl = await svgToPngDataUrl(svg);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-diagram.png`;
      a.click();
      onNotify('Diagram PNG downloaded!');
    } catch {
      onNotify('Could not export diagram PNG.');
    }
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
        <div className="card-title" style={{ margin: 0 }}>
          Visual Block &amp; Pin Diagram
        </div>
        <button type="button" className="pill-btn" onClick={handleDownloadPng}>
          <Download size={14} /> Download PNG
        </button>
      </div>

      <div className="diagram-frame">
        <svg
          id="project-wiring-svg"
          viewBox="0 0 680 360"
          width="100%"
          style={{ minWidth: 520, display: 'block', fontFamily: 'Inter, sans-serif' }}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="0" y="0" width="680" height="360" fill="#ffffff" rx="10" />
          {/* Subtle engineering grid */}
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f1f5f9" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="680" height="360" fill="url(#grid)" />

          {/* Title strip */}
          <text x="18" y="24" fontSize="12" fontWeight="700" fill="#0f172a">
            {title.slice(0, 56)} — Hardware &amp; Signal Flow
          </text>

          {/* Left Inputs */}
          {inputs.map((mod, idx) => {
            const y = 52 + idx * 105;
            const style = ROLE_COLORS.input;
            return (
              <g key={mod.id}>
                <path
                  d={`M 192 ${y + 38} C 228 ${y + 38}, 228 160, 258 160`}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.2"
                  strokeDasharray="4 2"
                />
                <circle cx="258" cy="160" r="3.5" fill="#2563eb" />
                <rect x="18" y={y} width="174" height="78" rx="10" fill={style.fill} stroke={style.stroke} strokeWidth="1.6" />
                <text x="28" y={y + 18} fontSize="9" fontWeight="700" fill={style.stroke}>
                  {style.label}
                </text>
                <text x="28" y={y + 36} fontSize="11.5" fontWeight="700" fill="#0f172a">
                  {mod.label.slice(0, 22)}
                </text>
                <text x="28" y={y + 56} fontSize="9.5" fill="#475569" fontFamily="monospace">
                  {mod.pins.slice(0, 2).join(' · ')}
                </text>
              </g>
            );
          })}

          {/* Center MCU */}
          {mcu && (
            <g>
              <rect
                x="258"
                y="92"
                width="164"
                height="136"
                rx="12"
                fill={ROLE_COLORS.mcu.fill}
                stroke={ROLE_COLORS.mcu.stroke}
                strokeWidth="2"
              />
              <text x="272" y="114" fontSize="9.5" fontWeight="700" fill={ROLE_COLORS.mcu.stroke}>
                MAIN BRAIN
              </text>
              <text x="272" y="136" fontSize="13" fontWeight="700" fill="#0f172a">
                {mcu.label.slice(0, 20)}
              </text>
              {mcu.pins.slice(0, 4).map((pin, pIdx) => (
                <text key={pin} x="272" y={158 + pIdx * 15} fontSize="10" fill="#334155" fontFamily="monospace">
                  • {pin}
                </text>
              ))}
            </g>
          )}

          {/* Right Outputs */}
          {outputs.map((mod, idx) => {
            const y = 52 + idx * 105;
            const style = ROLE_COLORS.output;
            return (
              <g key={mod.id}>
                <path
                  d={`M 422 160 C 452 160, 452 ${y + 38}, 488 ${y + 38}`}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.2"
                />
                <circle cx="488" cy={y + 38} r="3.5" fill="#059669" />
                <rect x="488" y={y} width="174" height="78" rx="10" fill={style.fill} stroke={style.stroke} strokeWidth="1.6" />
                <text x="498" y={y + 18} fontSize="9" fontWeight="700" fill={style.stroke}>
                  {style.label}
                </text>
                <text x="498" y={y + 36} fontSize="11.5" fontWeight="700" fill="#0f172a">
                  {mod.label.slice(0, 22)}
                </text>
                <text x="498" y={y + 56} fontSize="9.5" fill="#475569" fontFamily="monospace">
                  {mod.pins.slice(0, 2).join(' · ')}
                </text>
              </g>
            );
          })}

          {/* Bottom Power / Storage Bus */}
          {power && (
            <g>
              <line x1="340" y1="228" x2="340" y2="268" stroke="#dc2626" strokeWidth="2.2" />
              <rect
                x="180"
                y="268"
                width="320"
                height="62"
                rx="10"
                fill={ROLE_COLORS.power.fill}
                stroke={ROLE_COLORS.power.stroke}
                strokeWidth="1.6"
              />
              <text x="196" y="288" fontSize="9.5" fontWeight="700" fill={ROLE_COLORS.power.stroke}>
                POWER &amp; COMMON GND BUS
              </text>
              <text x="196" y="308" fontSize="11.5" fontWeight="700" fill="#0f172a">
                {power.label} ({power.pins.join(' | ')})
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Wire Legend + Table */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 12, marginBottom: 10, fontSize: 11.5, color: 'var(--text-muted)' }}>
        {Object.entries(WIRE_HEX).map(([name, hex]) => (
          <span key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: hex, display: 'inline-block' }} />
            {name.toUpperCase()}
          </span>
        ))}
      </div>

      <table className="wiring-table">
        <thead>
          <tr>
            <th>From</th>
            <th>Pin</th>
            <th>To</th>
            <th>Pin</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          {wiring.map((w, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 600 }}>{w.fromModule}</td>
              <td style={{ fontFamily: 'var(--font-mono)' }}>{w.fromPin}</td>
              <td style={{ fontWeight: 600 }}>{w.toModule}</td>
              <td style={{ fontFamily: 'var(--font-mono)', color: WIRE_HEX[w.wireColor] }}>{w.toPin}</td>
              <td style={{ color: 'var(--text-muted)' }}>{w.note || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
