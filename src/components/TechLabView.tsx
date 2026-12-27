import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Laptop,
  Play,
  ShieldAlert,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import type { TechTrack, TechTrackId } from '../types';
import { TECH_TRACKS } from '../data/techTracks';
import { evaluatePasswordStrength } from '../utils/passwordStrength';

interface TechLabViewProps {
  onAwardTechXp: (xp: number, title: string) => void;
  onImportTrackToStudio: (track: TechTrack) => void;
}

const DEFAULT_WEB_HTML = `<div class="card">
  <span class="tag">BEPC Guinée · 10e</span>
  <h2>Calculateur de Moyenne</h2>
  <p id="resultat">Cliquez pour simuler votre note pondérée.</p>
  <button id="btn">Calculer maintenant</button>
</div>`;

const DEFAULT_WEB_CSS = `body {
  font-family: system-ui, sans-serif;
  background: #f8fafc;
  padding: 16px;
  color: #0f172a;
}
.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 18px;
}
.tag {
  font-size: 11px;
  font-weight: 700;
  color: #1d4ed8;
  text-transform: uppercase;
}
button {
  background: #1d4ed8;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 14px;
  font-weight: 600;
  cursor: pointer;
}`;

const DEFAULT_WEB_JS = `const btn = document.getElementById('btn');
const out = document.getElementById('resultat');
btn.addEventListener('click', () => {
  const maths = 16 * 4;
  const fr = 15 * 4;
  const moyenne = ((maths + fr) / 8).toFixed(2);
  out.textContent = 'Moyenne pondérée : ' + moyenne + ' / 20 (Mention Bien)';
});`;

interface RawCsvRow {
  id: number;
  eleve: string;
  region: string;
  noteRaw: string;
}

const RAW_GUINEA_DATASET: RawCsvRow[] = [
  { id: 1, eleve: 'Mamadou Diallo', region: '  conakry ', noteRaw: '16.5' },
  { id: 2, eleve: 'Aïssatou Bah', region: 'LABÉ', noteRaw: '15.0' },
  { id: 3, eleve: 'Mamadou Diallo', region: 'Conakry', noteRaw: '16.5' }, // doublon
  { id: 4, eleve: 'Ibrahima Camara', region: 'kankan', noteRaw: '27.0' }, // aberration > 20
  { id: 5, eleve: 'Mariama Condé', region: 'N’Zérékoré', noteRaw: '14.5' },
  { id: 6, eleve: 'Ousmane Barry', region: 'Labé', noteRaw: '' }, // manquant
  { id: 7, eleve: 'Fatoumata Sylla', region: 'Kindia', noteRaw: '17.0' },
  { id: 8, eleve: 'Sékou Touré', region: 'Kankan', noteRaw: '13.5' },
];

const AI_DATASET = [
  { hours: 2, score: 7.5 },
  { hours: 4, score: 9.8 },
  { hours: 6, score: 11.4 },
  { hours: 8, score: 13.8 },
  { hours: 10, score: 15.6 },
  { hours: 12, score: 17.5 },
  { hours: 14, score: 18.9 },
];

const SECURITY_LOGS = [
  { id: 'log-1', ip: '197.149.12.8', path: '/cours/maths-9e', status: 200, threat: false, detail: 'Navigation élève normale' },
  { id: 'log-2', ip: '45.83.221.9', path: '/login?user=admin\' OR 1=1--', status: 403, threat: true, detail: 'Tentative Injection SQL' },
  { id: 'log-3', ip: '185.220.101.4', path: '/.env', status: 404, threat: true, detail: 'Scan fichier secrets (.env)' },
  { id: 'log-4', ip: '41.223.48.19', path: '/quiz/bepc', status: 200, threat: false, detail: 'Soumission quiz valide' },
  { id: 'log-5', ip: '91.132.147.80', path: '/api/login (38 échecs/min)', status: 401, threat: true, detail: 'Attaque par force brute' },
];

export function TechLabView({ onAwardTechXp, onImportTrackToStudio }: TechLabViewProps) {
  const [selectedTrackId, setSelectedTrackId] = useState<TechTrackId>('web-mobile');
  const [mode, setMode] = useState<'theory' | 'lab'>('theory');
  const [completedLabs, setCompletedLabs] = useState<Record<string, boolean>>({});

  // Web/Mobile Sandbox state
  const [htmlCode, setHtmlCode] = useState(DEFAULT_WEB_HTML);
  const [cssCode, setCssCode] = useState(DEFAULT_WEB_CSS);
  const [jsCode, setJsCode] = useState(DEFAULT_WEB_JS);
  const [devicePreview, setDevicePreview] = useState<'mobile' | 'desktop'>('mobile');

  // Cybersecurity Lab state
  const [sqlInput, setSqlInput] = useState("' OR '1'='1");
  const [passwordTest, setPasswordTest] = useState('Conakry2026!');
  const [shaPreview, setShaPreview] = useState('');
  const [scryptBusy, setScryptBusy] = useState(false);
  const [scryptResult, setScryptResult] = useState<{
    encoded: string;
    saltHex: string;
    digestHex: string;
    durationMs: number;
  } | null>(null);
  const [scryptError, setScryptError] = useState<string | null>(null);
  const [verifyCandidate, setVerifyCandidate] = useState('Conakry2026!');
  const [verifyStatus, setVerifyStatus] = useState<'idle' | 'match' | 'mismatch'>('idle');
  const [blockedIps, setBlockedIps] = useState<string[]>([]);

  // Data Engineering Lab state
  const [etlStage, setEtlStage] = useState<'bronze' | 'silver' | 'gold'>('bronze');
  const [sqlPreset, setSqlPreset] = useState<'by_region' | 'top_students'>('by_region');

  // AI / ML Lab state
  const [weight, setWeight] = useState<number>(0.6);
  const [bias, setBias] = useState<number>(4.0);
  const [promptAttempt, setPromptAttempt] = useState<'weak' | 'strong'>('strong');

  const track = TECH_TRACKS.find((t) => t.id === selectedTrackId) || TECH_TRACKS[0];

  useEffect(() => {
    let active = true;
    const hashInput = async () => {
      try {
        if (!window.crypto?.subtle) return;
        const encoded = new TextEncoder().encode(passwordTest);
        const digest = await window.crypto.subtle.digest('SHA-256', encoded);
        const hex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        if (active) setShaPreview(hex.slice(0, 32) + '...');
      } catch {
        // Ignore if crypto unavailable
      }
    };
    void hashInput();
    return () => {
      active = false;
    };
  }, [passwordTest]);

  const markLabCompleted = (trackId: TechTrackId, label: string) => {
    if (completedLabs[trackId]) return;
    setCompletedLabs((prev) => ({ ...prev, [trackId]: true }));
    onAwardTechXp(40, label);
  };

  // Web srcDoc
  const sandboxDoc = `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>${cssCode}</style></head><body>${htmlCode}<script>try{${jsCode}}catch(e){document.body.insertAdjacentHTML('beforeend','<pre style="color:red">'+e.message+'</pre>')}</script></body></html>`;

  // Cyber helpers
  const sqlInjected = /('|"|\sOR\s|--|;)/i.test(sqlInput);
  const pwdStrength = evaluatePasswordStrength(passwordTest);
  const entropyBits = pwdStrength.entropyBits;

  const handleGenerateScrypt = async () => {
    if (!passwordTest || scryptBusy) return;
    setScryptBusy(true);
    setScryptError(null);
    setVerifyStatus('idle');
    try {
      const res = await fetch('/api/security/hash-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordTest }),
      });
      const data = await res.json();
      if (!res.ok || !data?.encoded) {
        setScryptError(data?.error || 'Impossible de générer l’empreinte sécurisée.');
        return;
      }
      setScryptResult({
        encoded: data.encoded,
        saltHex: data.saltHex,
        digestHex: data.digestHex,
        durationMs: data.durationMs,
      });
      setVerifyCandidate(passwordTest);
    } catch {
      setScryptError('Serveur hors ligne : hachage serveur indisponible.');
    } finally {
      setScryptBusy(false);
    }
  };

  const handleVerifyScrypt = async () => {
    if (!scryptResult || !verifyCandidate || scryptBusy) return;
    setScryptBusy(true);
    setScryptError(null);
    try {
      const res = await fetch('/api/security/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: verifyCandidate,
          encodedHash: scryptResult.encoded,
        }),
      });
      const data = await res.json();
      if (!res.ok || typeof data?.match !== 'boolean') {
        setScryptError(data?.error || 'Erreur lors de la vérification.');
        return;
      }
      setVerifyStatus(data.match ? 'match' : 'mismatch');
    } catch {
      setScryptError('Serveur hors ligne : vérification indisponible.');
    } finally {
      setScryptBusy(false);
    }
  };
  const allThreatsBlocked = SECURITY_LOGS.filter((l) => l.threat).every((l) =>
    blockedIps.includes(l.ip)
  );

  // Data ETL calculations
  const silverRows = (() => {
    const seen = new Set<string>();
    const out: Array<{ eleve: string; region: string; note: number }> = [];
    for (const row of RAW_GUINEA_DATASET) {
      const cleanName = row.eleve.trim();
      const rawRegion = row.region.trim().toLowerCase();
      const cleanRegion =
        rawRegion === 'conakry'
          ? 'Conakry'
          : rawRegion === 'labé' || rawRegion === 'labe'
          ? 'Labé'
          : rawRegion === 'kankan'
          ? 'Kankan'
          : rawRegion === 'kindia'
          ? 'Kindia'
          : "N'Zérékoré";
      const noteNum = Number(row.noteRaw);
      if (!row.noteRaw || !Number.isFinite(noteNum) || noteNum < 0 || noteNum > 20) {
        continue;
      }
      const key = `${cleanName.toLowerCase()}|${cleanRegion}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ eleve: cleanName, region: cleanRegion, note: noteNum });
    }
    return out;
  })();

  const goldByRegion = (() => {
    const map: Record<string, { sum: number; count: number }> = {};
    for (const r of silverRows) {
      if (!map[r.region]) map[r.region] = { sum: 0, count: 0 };
      map[r.region].sum += r.note;
      map[r.region].count += 1;
    }
    return Object.entries(map)
      .map(([region, stat]) => ({
        region,
        avg: Math.round((stat.sum / stat.count) * 100) / 100,
        count: stat.count,
      }))
      .sort((a, b) => b.avg - a.avg);
  })();

  // AI MSE & Gradient Descent
  const currentMse =
    Math.round(
      (AI_DATASET.reduce((acc, p) => {
        const pred = weight * p.hours + bias;
        return acc + (p.score - pred) ** 2;
      }, 0) /
        AI_DATASET.length) *
        100
    ) / 100;

  const runGradientDescent = () => {
    let w = weight;
    let b = bias;
    const lr = 0.01;
    for (let step = 0; step < 30; step++) {
      let dw = 0;
      let db = 0;
      for (const p of AI_DATASET) {
        const err = w * p.hours + b - p.score;
        dw += (2 / AI_DATASET.length) * err * p.hours;
        db += (2 / AI_DATASET.length) * err;
      }
      w -= lr * dw;
      b -= lr * db;
    }
    setWeight(Math.round(w * 100) / 100);
    setBias(Math.round(b * 100) / 100);
  };

  const trackIcons: Record<TechTrackId, typeof Laptop> = {
    'web-mobile': Laptop,
    cybersecurity: ShieldAlert,
    'data-engineering': Database,
    'ai-ml': Cpu,
  };

  return (
    <div className="space-y-8">
      {/* Header & Track Selector */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Compétences d’avenir · Hors programme scolaire
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              Laboratoires Tech, Cybersécurité, Data & IA
            </h1>
            <p className="text-sm text-[#475569] max-w-2xl">
              Explorez des disciplines professionnelles avec des cours structurés, des sources
              officielles de référence et des simulateurs interactifs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onImportTrackToStudio(track)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#EFF6FF] shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            Ouvrir ce module dans Studio IA
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TECH_TRACKS.map((t) => {
            const Icon = trackIcons[t.id];
            const active = t.id === selectedTrackId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTrackId(t.id)}
                className={`text-left rounded-xl border overflow-hidden transition-all bg-white ${
                  active
                    ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15'
                    : 'border-[#E2E6ED] hover:border-[#94A3B8]'
                }`}
              >
                <div className="h-28 overflow-hidden bg-[#F1F5F9]">
                  <img src={t.image} alt={t.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="w-4 h-4 text-[#1D4ED8]" />
                    {completedLabs[t.id] && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#0F172A]">{t.title}</p>
                  <p className="text-[11px] text-[#64748B] line-clamp-2">{t.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mode Switcher: Théorie détaillée vs Simulateur Pratique */}
      <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[#E2E6ED] pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('theory')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
              mode === 'theory'
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                : 'bg-white text-[#475569] border-[#E2E6ED]'
            }`}
          >
            Théorie détaillée & Sources
          </button>
          <button
            type="button"
            onClick={() => setMode('lab')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border ${
              mode === 'lab'
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                : 'bg-white text-[#475569] border-[#E2E6ED]'
            }`}
          >
            <Code2 className="w-4 h-4" />
            Pratique simulée : {track.labTitle}
          </button>
        </div>
        <span className="text-xs font-mono text-[#64748B]">{track.levelLabel}</span>
      </div>

      {/* THEORY MODE */}
      {mode === 'theory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-3">
              <h2 className="font-display text-2xl font-bold text-[#0F172A]">{track.title}</h2>
              <p className="text-sm text-[#475569] leading-relaxed">{track.overview}</p>
              <button
                type="button"
                onClick={() => setMode('lab')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B]"
              >
                <Play className="w-3.5 h-3.5" />
                Passer à la pratique simulée (+40 XP)
              </button>
            </div>

            {track.modules.map((mod) => (
              <article
                key={mod.id}
                className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-3"
              >
                <h3 className="text-lg font-bold text-[#0F172A]">{mod.title}</h3>
                <p className="text-xs font-medium text-[#1D4ED8]">{mod.summary}</p>
                <div className="space-y-2.5 text-sm text-[#334155] leading-relaxed">
                  {mod.theory.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
                {mod.codeExample && (
                  <pre className="rounded-lg bg-[#0F172A] text-[#E2E8F0] p-4 text-xs font-mono overflow-x-auto">
                    {mod.codeExample}
                  </pre>
                )}
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E6ED] p-3 text-xs text-[#0F172A]">
                  <strong>À retenir :</strong> {mod.keyTakeaway}
                </div>
              </article>
            ))}
          </div>

          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-xl border border-[#E2E6ED] bg-white overflow-hidden">
              <img src={track.image} alt={track.title} className="w-full h-44 object-cover" />
              <div className="p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Sources officielles & Documentation
                </h3>
                <div className="space-y-2.5">
                  {track.sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-start justify-between gap-2 p-3 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] bg-[#F8FAFC]"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">{src.title}</p>
                        <p className="text-[11px] text-[#64748B]">{src.publisher}</p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* SIMULATED LAB MODE */}
      {mode === 'lab' && (
        <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E6ED] pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F172A]">{track.labTitle}</h2>
              <p className="text-xs text-[#64748B]">{track.labDescription}</p>
            </div>
            {completedLabs[track.id] && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Atelier validé (+40 XP)
              </span>
            )}
          </div>

          {/* 1. WEB & MOBILE LAB */}
          {track.id === 'web-mobile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#0F172A]">HTML</label>
                  <textarea
                    rows={5}
                    value={htmlCode}
                    onChange={(e) => setHtmlCode(e.target.value)}
                    className="w-full p-3 font-mono text-xs rounded-lg border border-[#CBD5E1] bg-[#0F172A] text-[#E2E8F0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#0F172A]">CSS Responsive</label>
                  <textarea
                    rows={5}
                    value={cssCode}
                    onChange={(e) => setCssCode(e.target.value)}
                    className="w-full p-3 font-mono text-xs rounded-lg border border-[#CBD5E1] bg-[#0F172A] text-[#E2E8F0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#0F172A]">JavaScript</label>
                  <textarea
                    rows={4}
                    value={jsCode}
                    onChange={(e) => setJsCode(e.target.value)}
                    className="w-full p-3 font-mono text-xs rounded-lg border border-[#CBD5E1] bg-[#0F172A] text-[#E2E8F0]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => markLabCompleted('web-mobile', 'Lab Web & Mobile exécuté')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white"
                >
                  Valider cet atelier pratique (+40 XP)
                </button>
              </div>

              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F172A]">Aperçu en direct</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDevicePreview('mobile')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border ${
                        devicePreview === 'mobile'
                          ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                          : 'border-[#E2E6ED] text-[#64748B]'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Mobile 360px
                    </button>
                    <button
                      type="button"
                      onClick={() => setDevicePreview('desktop')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border ${
                        devicePreview === 'desktop'
                          ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                          : 'border-[#E2E6ED] text-[#64748B]'
                      }`}
                    >
                      <Laptop className="w-3.5 h-3.5" />
                      Bureau
                    </button>
                  </div>
                </div>
                <div className="rounded-xl bg-[#F1F5F9] border border-[#E2E6ED] p-4 flex justify-center">
                  <iframe
                    title="Prévisualisation Web et Mobile"
                    sandbox="allow-scripts"
                    srcDoc={sandboxDoc}
                    className={`bg-white rounded-lg border border-[#CBD5E1] h-[380px] transition-all ${
                      devicePreview === 'mobile' ? 'w-[340px]' : 'w-full'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. CYBERSECURITY LAB */}
          {track.id === 'cybersecurity' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* SQL Injection tester */}
                <div className="rounded-lg border border-[#E2E6ED] p-4 space-y-3 bg-[#F8FAFC]">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    1. Testeur d’injection SQL (Vulnérable vs Paramétré)
                  </h3>
                  <input
                    type="text"
                    value={sqlInput}
                    onChange={(e) => setSqlInput(e.target.value)}
                    className="w-full px-3 py-2 font-mono text-xs rounded border border-[#CBD5E1] bg-white"
                  />
                  <div className="space-y-2 text-xs font-mono">
                    <div
                      className={`p-2.5 rounded border ${
                        sqlInjected
                          ? 'bg-rose-50 border-rose-300 text-rose-900'
                          : 'bg-white border-[#E2E6ED]'
                      }`}
                    >
                      <p className="font-bold mb-1">Requête concaténée (Vulnérable) :</p>
                      <p>SELECT * FROM eleves WHERE nom = &apos;{sqlInput}&apos;;</p>
                      <p className="mt-1 font-sans">
                        {sqlInjected
                          ? 'ALERTE : La logique SQL est altérée ! Accès non autorisé possible.'
                          : 'Entrée simple.'}
                      </p>
                    </div>
                    <div className="p-2.5 rounded border bg-emerald-50 border-emerald-300 text-emerald-900">
                      <p className="font-bold mb-1">Requête paramétrée (Sécurisée) :</p>
                      <p>SELECT * FROM eleves WHERE nom = $1; -- $1 = {JSON.stringify(sqlInput)}</p>
                      <p className="mt-1 font-sans">
                        Protégé : l’entrée reste traitée comme du texte inoffensif.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Password entropy, SHA-256 & real salted scrypt hashing */}
                <div className="rounded-lg border border-[#E2E6ED] p-4 space-y-3 bg-[#F8FAFC]">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    2. Analyseur de mot de passe &amp; Empreinte sécurisée
                  </h3>
                  <input
                    type="text"
                    value={passwordTest}
                    onChange={(e) => {
                      setPasswordTest(e.target.value);
                      setVerifyStatus('idle');
                    }}
                    placeholder="Testez un mot de passe..."
                    className="w-full px-3 py-2 font-mono text-xs rounded border border-[#CBD5E1] bg-white"
                  />
                  <div className="flex items-center justify-between text-xs">
                    <span>Entropie ({pwdStrength.label}) :</span>
                    <span className="font-mono font-bold text-[#0F172A]">{entropyBits} bits</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#E2E6ED] overflow-hidden">
                    <div
                      className={`h-full transition-all ${pwdStrength.barColor}`}
                      style={{ width: `${Math.min(100, entropyBits)}%` }}
                    />
                  </div>
                  {shaPreview && (
                    <p className="text-[11px] font-mono text-[#64748B] break-all">
                      SHA-256 rapide (sans sel, déconseillé) : {shaPreview}
                    </p>
                  )}

                  <div className="pt-1 border-t border-[#E2E6ED] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#0F172A]">
                        Empreinte sécurisée salée (démonstration)
                      </span>
                      <button
                        type="button"
                        disabled={scryptBusy || !passwordTest}
                        onClick={() => void handleGenerateScrypt()}
                        className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1D4ED8] rounded hover:bg-[#1E40AF] disabled:opacity-50"
                      >
                        {scryptBusy ? 'Calcul…' : scryptResult ? 'Regénérer (nouveau sel)' : 'Simuler un hash salé'}
                      </button>
                    </div>

                    {scryptError && (
                      <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded px-2 py-1">
                        {scryptError}
                      </p>
                    )}

                    {scryptResult && (
                      <div className="space-y-2 text-[11px] font-mono bg-white border border-[#CBD5E1] rounded p-2.5">
                        <p className="text-[#475569] break-all">
                          <span className="font-bold text-[#0F172A]">Sel :</span> {scryptResult.saltHex}
                        </p>
                        <p className="text-[#1D4ED8] break-all">
                          <span className="font-bold text-[#0F172A]">Digest :</span> {scryptResult.digestHex.slice(0, 48)}…
                        </p>
                        <p className="font-sans text-[#64748B]">
                          Relance la simulation pour observer qu’un même mot de passe produit une empreinte différente à chaque fois.
                        </p>
                        <div className="flex items-center gap-2 pt-1 font-sans">
                          <input
                            type="text"
                            value={verifyCandidate}
                            onChange={(e) => {
                              setVerifyCandidate(e.target.value);
                              setVerifyStatus('idle');
                            }}
                            placeholder="Tester une correspondance..."
                            className="flex-1 min-w-0 px-2 py-1 font-mono text-[11px] border border-[#CBD5E1] rounded"
                          />
                          <button
                            type="button"
                            disabled={scryptBusy || !verifyCandidate}
                            onClick={() => void handleVerifyScrypt()}
                            className="px-2.5 py-1 text-[11px] font-semibold border border-[#1D4ED8] text-[#1D4ED8] rounded hover:bg-[#EFF6FF] disabled:opacity-50"
                          >
                            Vérifier
                          </button>
                        </div>
                        {verifyStatus === 'match' && (
                          <p className="font-sans font-semibold text-emerald-700">
                            Correspondance confirmée (comparaison en temps constant).
                          </p>
                        )}
                        {verifyStatus === 'mismatch' && (
                          <p className="font-sans font-semibold text-rose-700">
                            Mot de passe différent du hash enregistré.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* SOC Log Audit */}
              <div className="rounded-lg border border-[#E2E6ED] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    3. Mission SOC : bloquez les 3 IPs malveillantes dans le journal serveur
                  </h3>
                  <span className="text-xs font-mono text-[#1D4ED8]">
                    {blockedIps.length} IP bloquée{blockedIps.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="space-y-2">
                  {SECURITY_LOGS.map((log) => {
                    const isBlocked = blockedIps.includes(log.ip);
                    return (
                      <div
                        key={log.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded border border-[#E2E6ED] bg-[#F8FAFC] text-xs"
                      >
                        <div className="font-mono">
                          <span className="font-bold text-[#0F172A]">{log.ip}</span> ·{' '}
                          <span className="text-[#475569]">{log.path}</span> · HTTP {log.status}
                          <p className="font-sans text-[11px] text-[#64748B]">{log.detail}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setBlockedIps((prev) =>
                              prev.includes(log.ip)
                                ? prev.filter((ip) => ip !== log.ip)
                                : [...prev, log.ip]
                            )
                          }
                          className={`px-3 py-1.5 rounded font-semibold shrink-0 ${
                            isBlocked
                              ? 'bg-rose-600 text-white'
                              : 'bg-white border border-[#CBD5E1] text-[#0F172A]'
                          }`}
                        >
                          {isBlocked ? 'IP bloquée' : 'Bloquer IP'}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={!allThreatsBlocked}
                  onClick={() =>
                    markLabCompleted('cybersecurity', 'Lab Cybersécurité SOC validé')
                  }
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white disabled:opacity-40"
                >
                  {allThreatsBlocked
                    ? 'Valider l’audit de sécurité (+40 XP)'
                    : 'Bloquez les 3 menaces ci-dessus pour valider'}
                </button>
              </div>
            </div>
          )}

          {/* 3. DATA ENGINEERING LAB */}
          {track.id === 'data-engineering' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'bronze', label: '1. Extract — Bronze (Données brutes)' },
                    { id: 'silver', label: '2. Transform — Silver (Nettoyé & Dédupliqué)' },
                    { id: 'gold', label: '3. Load & SQL — Gold (Analytique)' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setEtlStage(st.id)}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                      etlStage === st.id
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-[#475569] border-[#E2E6ED]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {etlStage === 'bronze' && (
                <div className="overflow-x-auto rounded-lg border border-[#E2E6ED]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] border-b border-[#E2E6ED]">
                      <tr>
                        <th className="p-3">ID</th>
                        <th className="p-3">Élève</th>
                        <th className="p-3">Région (brute)</th>
                        <th className="p-3">Note BEPC</th>
                        <th className="p-3">Anomalie détectée</th>
                      </tr>
                    </thead>
                    <tbody>
                      {RAW_GUINEA_DATASET.map((r) => {
                        const isOut = r.noteRaw === '27.0' || r.noteRaw === '';
                        const isDup = r.id === 3;
                        return (
                          <tr key={r.id} className="border-b border-[#E2E6ED]">
                            <td className="p-3 font-mono">{r.id}</td>
                            <td className="p-3">{r.eleve}</td>
                            <td className="p-3 font-mono">&quot;{r.region}&quot;</td>
                            <td className="p-3 font-mono">{r.noteRaw || 'NULL'}</td>
                            <td className="p-3">
                              {isDup ? (
                                <span className="text-amber-700 font-semibold">Doublon</span>
                              ) : isOut ? (
                                <span className="text-rose-700 font-semibold">Hors bornes / Null</span>
                              ) : (
                                <span className="text-[#64748B]">Casse/espaces à normaliser</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {etlStage === 'silver' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#475569]">
                    Pipeline appliqué : <code>TRIM()</code>, normalisation des noms de régions,
                    suppression des notes hors <code>[0 ; 20]</code> et déduplication (
                    {RAW_GUINEA_DATASET.length} lignes brutes → {silverRows.length} lignes valides).
                  </p>
                  <div className="overflow-x-auto rounded-lg border border-[#E2E6ED]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-emerald-50 border-b border-[#E2E6ED]">
                        <tr>
                          <th className="p-3">Élève</th>
                          <th className="p-3">Région normalisée</th>
                          <th className="p-3">Note /20</th>
                        </tr>
                      </thead>
                      <tbody>
                        {silverRows.map((r, i) => (
                          <tr key={i} className="border-b border-[#E2E6ED]">
                            <td className="p-3 font-semibold">{r.eleve}</td>
                            <td className="p-3">{r.region}</td>
                            <td className="p-3 font-mono">{r.note.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {etlStage === 'gold' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSqlPreset('by_region')}
                      className={`px-3 py-1.5 text-xs font-mono rounded border ${
                        sqlPreset === 'by_region'
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'border-[#CBD5E1]'
                      }`}
                    >
                      GROUP BY region ORDER BY AVG(note) DESC
                    </button>
                    <button
                      type="button"
                      onClick={() => setSqlPreset('top_students')}
                      className={`px-3 py-1.5 text-xs font-mono rounded border ${
                        sqlPreset === 'top_students'
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'border-[#CBD5E1]'
                      }`}
                    >
                      SELECT * WHERE note &gt;= 15
                    </button>
                  </div>

                  {sqlPreset === 'by_region' ? (
                    <div className="space-y-2.5">
                      {goldByRegion.map((row) => (
                        <div key={row.region} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-[#0F172A]">
                              {row.region} ({row.count} élève{row.count > 1 ? 's' : ''})
                            </span>
                            <span className="font-mono font-bold text-[#0F766E]">
                              {row.avg.toFixed(2)} / 20
                            </span>
                          </div>
                          <div className="h-2.5 bg-[#E2E6ED] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0F766E]"
                              style={{ width: `${(row.avg / 20) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {silverRows
                        .filter((r) => r.note >= 15)
                        .map((r, i) => (
                          <div
                            key={i}
                            className="flex justify-between p-3 rounded border border-[#E2E6ED] text-xs"
                          >
                            <span className="font-semibold">{r.eleve} ({r.region})</span>
                            <span className="font-mono font-bold text-emerald-700">
                              {r.note.toFixed(1)} / 20
                            </span>
                          </div>
                        ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      markLabCompleted('data-engineering', 'Pipeline ETL Data Engineering validé')
                    }
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] text-white"
                  >
                    Valider ce pipeline ETL (+40 XP)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 4. AI / ML LAB */}
          {track.id === 'ai-ml' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Entraîneur de régression linéaire (Heures d’étude → Note BEPC)
                </h3>
                <svg
                  viewBox="0 0 420 250"
                  className="w-full h-auto rounded-lg border border-[#E2E6ED] bg-[#F8FAFC]"
                >
                  {/* Axes */}
                  <line x1="40" y1="20" x2="40" y2="215" stroke="#94A3B8" strokeWidth="1.5" />
                  <line x1="40" y1="215" x2="400" y2="215" stroke="#94A3B8" strokeWidth="1.5" />
                  {/* Predicted line */}
                  {(() => {
                    const y0 = 215 - (Math.max(0, Math.min(20, weight * 0 + bias)) / 20) * 190;
                    const y16 = 215 - (Math.max(0, Math.min(20, weight * 16 + bias)) / 20) * 190;
                    return (
                      <line
                        x1="40"
                        y1={y0}
                        x2="392"
                        y2={y16}
                        stroke="#6D28D9"
                        strokeWidth="2.5"
                      />
                    );
                  })()}
                  {/* Data points */}
                  {AI_DATASET.map((pt, idx) => {
                    const cx = 40 + (pt.hours / 16) * 352;
                    const cy = 215 - (pt.score / 20) * 190;
                    return (
                      <circle key={idx} cx={cx} cy={cy} r="5" fill="#1D4ED8" stroke="#fff" strokeWidth="1.5" />
                    );
                  })}
                  <text x="210" y="238" textAnchor="middle" className="fill-[#475569] text-[10px]">
                    Heures de révision / semaine (0 → 16 h)
                  </text>
                  <text x="16" y="120" textAnchor="middle" transform="rotate(-90 16 120)" className="fill-[#475569] text-[10px]">
                    Note /20
                  </text>
                </svg>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="text-xs font-medium text-[#0F172A] space-y-1">
                    Poids w (pente) : <span className="font-mono font-bold">{weight.toFixed(2)}</span>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.05"
                      value={weight}
                      onChange={(e) => setWeight(Number(e.target.value))}
                      className="w-full accent-[#6D28D9]"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#0F172A] space-y-1">
                    Biais b (ordonnée) : <span className="font-mono font-bold">{bias.toFixed(2)}</span>
                    <input
                      type="range"
                      min="0"
                      max="12"
                      step="0.2"
                      value={bias}
                      onChange={(e) => setBias(Number(e.target.value))}
                      className="w-full accent-[#6D28D9]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E6ED] text-xs font-mono">
                    ŷ = {weight.toFixed(2)}·x + {bias.toFixed(2)} | MSE ={' '}
                    <strong className={currentMse < 0.8 ? 'text-emerald-700' : 'text-rose-700'}>
                      {currentMse}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={runGradientDescent}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#6D28D9] text-white"
                  >
                    Lancer Descente de Gradient
                  </button>
                  <button
                    type="button"
                    disabled={currentMse >= 1.2}
                    onClick={() => markLabCompleted('ai-ml', 'Modèle ML entraîné (MSE < 1.2)')}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white disabled:opacity-40"
                  >
                    Valider MSE &lt; 1.2 (+40 XP)
                  </button>
                </div>
              </div>

              {/* Prompt Engineering comparison */}
              <div className="lg:col-span-5 rounded-lg border border-[#E2E6ED] bg-[#F8FAFC] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Comparateur de Prompt Engineering
                </h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPromptAttempt('weak')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded border ${
                      promptAttempt === 'weak'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white border-[#E2E6ED]'
                    }`}
                  >
                    Prompt vague
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptAttempt('strong')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded border ${
                      promptAttempt === 'strong'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white border-[#E2E6ED]'
                    }`}
                  >
                    Prompt structuré (Rôle + Format)
                  </button>
                </div>
                {promptAttempt === 'weak' ? (
                  <div className="space-y-2 text-xs">
                    <p className="font-mono bg-white p-2.5 rounded border border-[#E2E6ED]">
                      « Explique Thalès »
                    </p>
                    <p className="text-[#475569]">
                      Résultat : réponse trop générale, parfois niveau universitaire, sans exercice
                      adapté à la 10e année BEPC.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    <p className="font-mono bg-white p-2.5 rounded border border-[#E2E6ED]">
                      « Agis comme un professeur de maths en 10e année en Guinée. Explique le
                      théorème de Thalès en 3 étapes avec 1 exemple chiffré et 1 piège à éviter au
                      BEPC. »
                    </p>
                    <p className="text-emerald-800 font-medium">
                      Résultat : précis, au bon niveau scolaire et directement actionnable.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
