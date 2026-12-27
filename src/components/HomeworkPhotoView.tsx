import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertTriangle,
  BookCheck,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FileUp,
  HelpCircle,
  Lightbulb,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  GradeLevel,
  HomeworkPhotoAnalysis,
  SubjectFilterId,
} from '../types';
import { SUBJECTS } from '../data/subjects';
import { GRADE_LABELS, GRADE_LEVELS } from '../utils/learning';
import {
  formatHomeworkAnalysisForStudio,
  normalizeHomeworkAnalysis,
  parseDataUrlImage,
} from '../utils/homeworkPhoto';

interface HomeworkPhotoViewProps {
  defaultGrade: GradeLevel;
  onAwardHomeworkXp: (subjectId: SubjectFilterId, xp: number, title: string) => void;
  onImportToStudio: (title: string, content: string) => void;
}

interface CompressedPhoto {
  previewDataUrl: string;
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
  width: number;
  height: number;
  sizeKb: number;
}

async function compressImageFile(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Veuillez sélectionner un fichier image valide (JPG, PNG ou WebP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier sélectionné.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Image illisible ou format non pris en charge.'));
    el.src = rawDataUrl;
  });

  const maxSide = 1400;
  const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
  const targetWidth = Math.max(1, Math.round((img.width || 800) * scale));
  const targetHeight = Math.max(1, Math.round((img.height || 600) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible de traiter cette image ici.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const outputDataUrl = canvas.toDataURL('image/jpeg', 0.85);
  const parsed = parseDataUrlImage(outputDataUrl);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  return {
    previewDataUrl: outputDataUrl,
    base64: parsed.base64,
    mimeType: parsed.mimeType,
    fileName: file.name || 'devoir.jpg',
    width: targetWidth,
    height: targetHeight,
    sizeKb: Math.max(1, Math.round((parsed.base64.length * 3) / 4 / 1024)),
  };
}

export function HomeworkPhotoView({
  defaultGrade,
  onAwardHomeworkXp,
  onImportToStudio,
}: HomeworkPhotoViewProps) {
  const [subjectId, setSubjectId] = useState<SubjectFilterId>('mix');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(defaultGrade);
  const [studentQuestion, setStudentQuestion] = useState('');
  const [photo, setPhoto] = useState<CompressedPhoto | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [analysis, setAnalysis] = useState<HomeworkPhotoAnalysis | null>(null);
  const [revealedChecks, setRevealedChecks] = useState<Record<number, boolean>>({});
  const [awardedForCurrentPhoto, setAwardedForCurrentPhoto] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSelectedFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    setAnalysis(null);
    setRevealedChecks({});
    setAwardedForCurrentPhoto(false);
    try {
      const compressed = await compressImageFile(file);
      setPhoto(compressed);
    } catch (err) {
      setPhoto(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de préparer cette photo.'
      );
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleSelectedFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    void handleSelectedFile(file);
  };

  const handleReset = () => {
    setPhoto(null);
    setAnalysis(null);
    setErrorMsg('');
    setRevealedChecks({});
    setAwardedForCurrentPhoto(false);
  };

  const handleAnalyze = async () => {
    if (!photo) {
      setErrorMsg('Prenez une photo ou importez une image de votre devoir avant de lancer l’analyse.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    setRevealedChecks({});

    try {
      const response = await fetch('/api/ai/homework-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: photo.base64,
          mimeType: photo.mimeType,
          subjectId,
          gradeLevel,
          studentQuestion: studentQuestion.trim(),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        analysis?: unknown;
        error?: string;
      };

      if (!response.ok || !data.analysis) {
        throw new Error(
          data.error || 'L’analyse du devoir a échoué. Vérifiez votre connexion ou la netteté de la photo.'
        );
      }

      const normalized = normalizeHomeworkAnalysis(data.analysis);
      setAnalysis(normalized);

      if (!awardedForCurrentPhoto) {
        onAwardHomeworkXp(
          subjectId,
          20,
          `Photo de devoir : ${normalized.detectedSubject} (${normalized.chapterTopic})`
        );
        setAwardedForCurrentPhoto(true);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de contacter le tuteur IA pour cette photo.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleImportStudio = () => {
    if (!analysis) return;
    const content = formatHomeworkAnalysisForStudio(analysis);
    onImportToStudio(`Devoir : ${analysis.detectedSubject} — ${analysis.chapterTopic}`, content);
  };

  return (
    <div className="space-y-8" data-testid="homework-photo-view">
      {/* Header */}
      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 no-print">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Tuteur Photo · Programme Collège Guinée (7e–10e)</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A] tracking-tight">
            Aide aux devoirs par photo
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Prenez en photo votre cahier ou une feuille d’exercice pour obtenir la méthode étape par étape, les formules et les pièges à éviter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Prendre une photo</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors"
          >
            <FileUp className="w-4 h-4" aria-hidden="true" />
            <span>Choisir une image</span>
          </button>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleInputChange}
          aria-label="Prendre une photo avec l'appareil photo"
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleInputChange}
          aria-label="Importer une image depuis l'appareil"
          className="hidden"
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Photo Capture + Settings */}
        <section className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="hw-subject" className="block text-xs font-semibold text-[#0F172A]">
                Matière du devoir
              </label>
              <select
                id="hw-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value as SubjectFilterId)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
              >
                <option value="mix">Détection automatique</option>
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="hw-grade" className="block text-xs font-semibold text-[#0F172A]">
                Niveau (Guinée)
              </label>
              <select
                id="hw-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
              >
                {GRADE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {GRADE_LABELS[lvl]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dropzone / Preview */}
          {!photo ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
                dragActive
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC]'
              }`}
            >
              <Camera className="w-9 h-9 text-[#1D4ED8] mx-auto mb-3" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#0F172A]">
                Déposez la photo de votre devoir ici
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Formats JPEG, PNG ou WebP · Cadrez bien tout l’énoncé à la lumière du jour.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
                >
                  Ouvrir l’appareil photo
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9]"
                >
                  Parcourir mes fichiers
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden border border-[#E2E6ED] bg-[#0F172A]/5">
                <img
                  src={photo.previewDataUrl}
                  alt={`Aperçu du devoir : ${photo.fileName}`}
                  className="w-full max-h-72 object-contain mx-auto"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span className="truncate max-w-[200px]">
                  {photo.fileName} ({photo.width}×{photo.height} · {photo.sizeKb} Ko)
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Changer de photo</span>
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="hw-question" className="block text-xs font-semibold text-[#0F172A]">
              Précisez ce qui vous bloque (optionnel)
            </label>
            <textarea
              id="hw-question"
              rows={3}
              maxLength={800}
              value={studentQuestion}
              onChange={(e) => setStudentQuestion(e.target.value)}
              placeholder="Ex. Je ne sais pas quelle formule utiliser à la question 2, ou comment rédiger l'introduction..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-3"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading || !photo}
            onClick={() => void handleAnalyze()}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>
              {loading
                ? 'Analyse de la photo et des règles en cours...'
                : 'Expliquer comment faire et les règles'}
            </span>
          </button>
        </section>

        {/* Right Column: Structured Pedagogical Method */}
        <section className="lg:col-span-7 space-y-5">
          {loading ? (
            <div className="bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center space-y-3">
              <div className="w-9 h-9 rounded-full border-2 border-[#1D4ED8] border-t-transparent animate-spin mx-auto" />
              <p className="text-sm font-semibold text-[#0F172A]">
                Analyse de ton devoir...
              </p>
              <p className="text-xs text-[#64748B]">
                Préparation des étapes et des règles.
              </p>
            </div>
          ) : !analysis ? (
            <div className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                  Comment fonctionne l’assistant photo de devoirs ?
                </h2>
                <p className="mt-1 text-sm text-[#475569]">
                  Au lieu de donner une simple réponse à recopier, EduGui vous montre la méthode complète pour réussir seul en classe et au BEPC.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="border border-[#E2E6ED] rounded-xl p-4 space-y-1.5">
                  <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                    <BookCheck className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                    <span>1. Règles &amp; formules exigées</span>
                  </p>
                  <p className="text-[#64748B] leading-relaxed">
                    Conditions des théorèmes (Pythagore, Thalès), unités SI, équilibrage chimique ou plan de rédaction.
                  </p>
                </div>

                <div className="border border-[#E2E6ED] rounded-xl p-4 space-y-1.5">
                  <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                    <span>2. Marche à suivre étape par étape</span>
                  </p>
                  <p className="text-[#64748B] leading-relaxed">
                    Chaque étape explique quoi faire en premier, comment justifier et comment présenter votre copie.
                  </p>
                </div>

                <div className="border border-[#E2E6ED] rounded-xl p-4 space-y-1.5">
                  <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-rose-600" aria-hidden="true" />
                    <span>3. Pièges classiques signalés</span>
                  </p>
                  <p className="text-[#64748B] leading-relaxed">
                    Erreurs d’unités, fautes d’accord, oubli de justification ou hors-sujet fréquents en examen.
                  </p>
                </div>

                <div className="border border-[#E2E6ED] rounded-xl p-4 space-y-1.5">
                  <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    <span>4. Amorçage guidé &amp; PDF</span>
                  </p>
                  <p className="text-[#64748B] leading-relaxed">
                    Une première piste concrète pour démarrer, exportable en PDF ou vers le Studio IA.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
              {/* Top Result Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E2E6ED] pb-5">
                <div>
                  <p className="text-xs font-semibold text-[#1D4ED8]">
                    {analysis.detectedSubject} · {gradeLevel} année
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-[#0F172A]">
                    {analysis.chapterTopic}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0]"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Imprimer / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleImportStudio}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ouvrir dans Studio IA</span>
                  </button>
                </div>
              </div>

              {/* Summary */}
              <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-xl p-4 space-y-1">
                <h3 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
                  Ce que demande le devoir
                </h3>
                <p className="text-sm text-[#334155] leading-relaxed">{analysis.summary}</p>
              </div>

              {/* Rules to respect */}
              {analysis.rulesToRespect.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
                    <BookCheck className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                    <span>Règles et formules à respecter</span>
                  </h3>
                  <ul className="space-y-2">
                    {analysis.rulesToRespect.map((rule, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-[#1E293B] bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-lg px-3.5 py-2.5"
                      >
                        <CheckCircle2
                          className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Step by step method */}
              {analysis.stepByStepMethod.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                    <span>Comment faire : méthode étape par étape</span>
                  </h3>
                  <ol className="space-y-3">
                    {analysis.stepByStepMethod.map((step, idx) => (
                      <li
                        key={idx}
                        className="border border-[#E2E6ED] rounded-xl p-4 space-y-2"
                      >
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Étape {idx + 1} · {step.stepTitle}
                        </p>
                        <p className="text-sm text-[#475569] leading-relaxed">
                          {step.explanation}
                        </p>
                        {step.exampleOrFormula && (
                          <div className="font-mono text-xs bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg px-3 py-2 text-[#0F172A]">
                            {step.exampleOrFormula}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Guided Starter & Common Traps */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-emerald-200 bg-emerald-50/50 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-xs font-semibold text-emerald-900 uppercase tracking-wider">
                    Pour bien démarrer votre copie
                  </h3>
                  <p className="text-sm text-emerald-950 leading-relaxed">
                    {analysis.guidedStarter}
                  </p>
                </div>

                {analysis.commonTraps.length > 0 && (
                  <div className="border border-amber-200 bg-amber-50/60 rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-semibold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pièges fréquents à éviter</span>
                    </h3>
                    <ul className="space-y-1 text-xs text-amber-950">
                      {analysis.commonTraps.map((trap, i) => (
                        <li key={i}>• {trap}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Self-check Questions */}
              {analysis.selfCheckQuestions.length > 0 && (
                <div className="border-t border-[#E2E6ED] pt-5 space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Vérifiez que vous avez compris avant de rédiger
                  </h3>
                  <div className="space-y-2.5">
                    {analysis.selfCheckQuestions.map((item, idx) => {
                      const open = Boolean(revealedChecks[idx]);
                      return (
                        <div
                          key={idx}
                          className="border border-[#E2E6ED] rounded-xl p-4 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-medium text-[#0F172A]">
                              {item.question}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedChecks((prev) => ({
                                  ...prev,
                                  [idx]: !prev[idx],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] shrink-0 no-print"
                            >
                              {open ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Masquer</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Vérifier</span>
                                </>
                              )}
                            </button>
                          </div>
                          {open && (
                            <p className="text-xs text-[#334155] bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg p-3">
                              {item.expectedIdea}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
