import { useState, type ChangeEvent } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  Headphones,
  HelpCircle,
  Layers,
  ListChecks,
  Loader2,
  Mic,
  Network,
  Plus,
  RotateCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { GradeLevel, Lesson, NotebookSource, TechTrack } from '../types';
import { NOTEBOOK_STUDIO_IMAGE, SUBJECTS } from '../data/subjects';
import { LESSONS } from '../data/lessons';
import { TECH_TRACKS } from '../data/techTracks';
import { GRADE_LABELS, GRADE_LEVELS } from '../utils/learning';
import {
  validateCourseInput,
  type CourseExplanationResult,
  type ExplainStyle,
  type VoiceExplainMode,
} from '../utils/courseExplainer';

interface GeneratedQuizItem {
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

interface MindmapData {
  centralTopic: string;
  branches: Array<{
    title: string;
    summary: string;
    subtopics: string[];
  }>;
}

interface StudioFlashcard {
  front: string;
  back: string;
  formula?: string;
  subjectHint?: string;
}

interface StudioTimelineData {
  title: string;
  events: Array<{
    period: string;
    title: string;
    summary: string;
    citation: string;
  }>;
}

interface StudioActionPlanData {
  title: string;
  priorityAlert: string;
  days: Array<{
    dayLabel: string;
    focus: string;
    tasks: string[];
  }>;
}

interface NotebookStudioViewProps {
  gradeLevel: GradeLevel;
  sources: NotebookSource[];
  onUpdateSources: (next: NotebookSource[]) => void;
  onAwardXp?: (xp: number, title: string) => void;
  onImportFlashcardsToRevisions?: (cards: StudioFlashcard[]) => void;
}

type StudioTab = 'voice_explainer' | 'chat' | 'deliverables' | 'quiz';
type TutorMode = 'notebook' | 'tutor' | 'essay_check';

export function buildSourceFromLesson(lesson: Lesson): NotebookSource {
  const sectionsText = lesson.sections
    .map(
      (s) =>
        `## ${s.heading}\n${s.body}${s.formula ? `\nFormule : ${s.formula}` : ''}${
          s.example ? `\nExemple : ${s.example}` : ''
        }`
    )
    .join('\n\n');
  const content = `${lesson.summary}\n\nObjectifs :\n- ${lesson.objectives.join(
    '\n- '
  )}\n\n${sectionsText}\n\nÀ retenir : ${lesson.keyTakeaway}`;
  return {
    id: `lesson-${lesson.id}`,
    title: `${lesson.title} (${lesson.gradeLevel})`,
    origin: 'Programme Collège Guinée',
    content,
    wordCount: content.trim().split(/\s+/).length,
    selected: true,
  };
}

export function buildSourceFromTechTrack(track: TechTrack): NotebookSource {
  const content = `${track.overview}\n\n${track.modules
    .map((m) => `## ${m.title}\n${m.summary}\n${m.theory.join('\n')}\nÀ retenir : ${m.keyTakeaway}`)
    .join('\n\n')}`;
  return {
    id: `tech-${track.id}`,
    title: track.title,
    origin: 'Filière Tech & IA',
    content,
    wordCount: content.trim().split(/\s+/).length,
    selected: true,
  };
}

export function NotebookStudioView({
  gradeLevel,
  sources,
  onUpdateSources,
  onAwardXp,
  onImportFlashcardsToRevisions,
}: NotebookStudioViewProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('chat');
  const [tutorMode, setTutorMode] = useState<TutorMode>('notebook');
  const [subjectLabel, setSubjectLabel] = useState('Programme Collège Guinée');

  // Add source form
  const [showAddSource, setShowAddSource] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [importChoice, setImportChoice] = useState('');

  // Chat state
  const [promptInput, setPromptInput] = useState('');
  const [messages, setMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; citations?: Array<{ tag: string; title: string }> }>
  >([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  // Deliverables state
  const [deliverableLoading, setDeliverableLoading] = useState<string | null>(null);
  const [briefingText, setBriefingText] = useState('');
  const [studyGuideText, setStudyGuideText] = useState('');
  const [faqItems, setFaqItems] = useState<Array<{ question: string; answer: string }>>([]);
  const [mindmapData, setMindmapData] = useState<MindmapData | null>(null);
  const [studioFlashcards, setStudioFlashcards] = useState<StudioFlashcard[]>([]);
  const [studioCardIdx, setStudioCardIdx] = useState(0);
  const [studioCardFlipped, setStudioCardFlipped] = useState(false);
  const [cardsImportedToast, setCardsImportedToast] = useState(false);
  const [studioTimeline, setStudioTimeline] = useState<StudioTimelineData | null>(null);
  const [studioActionPlan, setStudioActionPlan] = useState<StudioActionPlanData | null>(null);

  // Audio Overview state
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioOverview, setAudioOverview] = useState<{
    title: string;
    turns: Array<{ speaker: string; line: string }>;
    audioSrc: string;
  } | null>(null);

  // Custom Quiz state
  const [quizTopic, setQuizTopic] = useState('Indépendance de la Guinée (1958) & Géographie');
  const [quizGrade, setQuizGrade] = useState<GradeLevel>(gradeLevel);
  const [quizCount, setQuizCount] = useState<number>(5);
  const [quizLoading, setQuizLoading] = useState(false);
  const [generatedQuiz, setGeneratedQuiz] = useState<GeneratedQuizItem[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Course Text + Voice Explainer state
  const [courseTitle, setCourseTitle] = useState('');
  const [courseContent, setCourseContent] = useState('');
  const [explainGrade, setExplainGrade] = useState<GradeLevel>(gradeLevel);
  const [explainSubject, setExplainSubject] = useState('Programme Collège Guinée');
  const [explainStyle, setExplainStyle] = useState<ExplainStyle>('clear');
  const [voiceMode, setVoiceMode] = useState<VoiceExplainMode>('single');
  const [explainLoading, setExplainLoading] = useState(false);
  const [voiceExplainResult, setVoiceExplainResult] = useState<{
    analysis: CourseExplanationResult;
    voiceMode: VoiceExplainMode;
    audioSrc: string;
    fileSlug: string;
  } | null>(null);

  const selectedSources = sources.filter((s) => s.selected);

  const handleToggleSource = (id: string) => {
    onUpdateSources(sources.map((s) => (s.id === id ? { ...s, selected: !s.selected } : s)));
  };

  const handleRemoveSource = (id: string) => {
    onUpdateSources(sources.filter((s) => s.id !== id));
  };

  const handleAddTextSource = () => {
    const title = newTitle.trim();
    const content = newContent.trim();
    if (!title || content.length < 20) {
      setApiError('Saisissez un titre et au moins quelques lignes de texte pour la source.');
      return;
    }
    setApiError('');
    const next: NotebookSource = {
      id: `custom-${Date.now()}`,
      title: title.slice(0, 100),
      origin: 'Note personnelle',
      content: content.slice(0, 8000),
      wordCount: content.split(/\s+/).length,
      selected: true,
    };
    onUpdateSources([next, ...sources]);
    setNewTitle('');
    setNewContent('');
    setShowAddSource(false);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (!text.trim()) {
        setApiError('Le fichier sélectionné est vide.');
        return;
      }
      const next: NotebookSource = {
        id: `file-${Date.now()}`,
        title: file.name.slice(0, 100),
        origin: 'Fichier importé',
        content: text.slice(0, 8000),
        wordCount: text.trim().split(/\s+/).length,
        selected: true,
      };
      onUpdateSources([next, ...sources]);
      setApiError('');
    } catch {
      setApiError('Impossible de lire ce fichier texte.');
    } finally {
      e.target.value = '';
    }
  };

  const handleQuickImport = (val: string) => {
    setImportChoice(val);
    if (!val) return;
    if (val.startsWith('lesson:')) {
      const lesson = LESSONS.find((l) => l.id === val.replace('lesson:', ''));
      if (lesson && !sources.some((s) => s.id === `lesson-${lesson.id}`)) {
        onUpdateSources([buildSourceFromLesson(lesson), ...sources]);
      }
    } else if (val.startsWith('tech:')) {
      const track = TECH_TRACKS.find((t) => t.id === val.replace('tech:', ''));
      if (track && !sources.some((s) => s.id === `tech-${track.id}`)) {
        onUpdateSources([buildSourceFromTechTrack(track), ...sources]);
      }
    }
    setImportChoice('');
  };

  const handleSendChat = async () => {
    const q = promptInput.trim();
    if (!q || chatLoading) return;
    setApiError('');

    if (tutorMode === 'notebook' && selectedSources.length === 0) {
      setApiError('Sélectionnez au moins une source à gauche.');
      return;
    }

    const nextHistory = [...messages, { role: 'user' as const, text: q }];
    setMessages(nextHistory);
    setPromptInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: q,
          mode: tutorMode,
          gradeLevel,
          subjectLabel,
          sources: selectedSources.map((s) => ({ id: s.id, title: s.title, content: s.content })),
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error || 'Erreur lors de la réponse du Tuteur IA.');
        return;
      }
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          text: data.answer || 'Réponse vide reçue.',
          citations: Array.isArray(data.citations) ? data.citations : [],
        },
      ]);
    } catch {
      setApiError('Connexion impossible. Vérifiez votre réseau.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateDeliverable = async (
    mode: 'briefing' | 'study_guide' | 'faq' | 'mindmap' | 'flashcards' | 'timeline' | 'action_plan'
  ) => {
    if (selectedSources.length === 0) {
      setApiError('Cochez au moins une source à gauche pour générer ce document.');
      return;
    }
    setApiError('');
    setDeliverableLoading(mode);
    try {
      const res = await fetch('/api/ai/notebook-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          sources: selectedSources.map((s) => ({ id: s.id, title: s.title, content: s.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error || 'Échec de génération dans le Studio.');
        return;
      }
      if (mode === 'briefing') setBriefingText(data.content || '');
      if (mode === 'study_guide') setStudyGuideText(data.content || '');
      if (mode === 'faq') setFaqItems(Array.isArray(data.faq) ? data.faq : []);
      if (mode === 'mindmap') setMindmapData(data.mindmap || null);
      if (mode === 'flashcards') {
        const cards = Array.isArray(data.flashcards) ? data.flashcards : [];
        setStudioFlashcards(cards);
        setStudioCardIdx(0);
        setStudioCardFlipped(false);
        setCardsImportedToast(false);
      }
      if (mode === 'timeline') setStudioTimeline(data.timeline || null);
      if (mode === 'action_plan') setStudioActionPlan(data.actionPlan || null);
      onAwardXp?.(15, `Studio IA : ${mode}`);
    } catch {
      setApiError('Connexion impossible. Vérifiez votre réseau.');
    } finally {
      setDeliverableLoading(null);
    }
  };

  const handleGenerateAudioOverview = async () => {
    if (selectedSources.length === 0) {
      setApiError('Cochez au moins une source avant de générer le podcast audio.');
      return;
    }
    setApiError('');
    setAudioLoading(true);
    try {
      const res = await fetch('/api/ai/audio-overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sources: selectedSources.map((s) => ({ id: s.id, title: s.title, content: s.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        setApiError(data.error || 'Impossible de générer le flux audio du podcast.');
        return;
      }
      const mime = data.mimeType || 'audio/wav';
      setAudioOverview({
        title: data.title || 'Résumé Audio',
        turns: Array.isArray(data.turns) ? data.turns : [],
        audioSrc: `data:${mime};base64,${data.audioBase64}`,
      });
      onAwardXp?.(20, 'Podcast audio généré');
    } catch {
      setApiError('Erreur réseau lors de la création audio.');
    } finally {
      setAudioLoading(false);
    }
  };

  const handleGenerateCustomQuiz = async () => {
    if (!quizTopic.trim() && selectedSources.length === 0) {
      setApiError('Indiquez un sujet ou cochez au moins une source.');
      return;
    }
    setApiError('');
    setQuizLoading(true);
    setQuizAnswers({});
    setQuizSubmitted(false);
    try {
      const res = await fetch('/api/ai/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: quizTopic,
          gradeLevel: quizGrade,
          count: quizCount,
          sources: selectedSources.map((s) => ({ id: s.id, title: s.title, content: s.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error || 'Impossible de générer le quiz.');
        return;
      }
      setGeneratedQuiz(Array.isArray(data.questions) ? data.questions : []);
    } catch {
      setApiError('Erreur réseau lors de la génération du quiz.');
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSubmitCustomQuiz = () => {
    if (generatedQuiz.length === 0 || quizSubmitted) return;
    setQuizSubmitted(true);
    const correct = generatedQuiz.reduce(
      (acc, q, idx) => (quizAnswers[idx] === q.correctIndex ? acc + 1 : acc),
      0
    );
    const xp = correct * 10 + 10;
    onAwardXp?.(xp, `Quiz IA : ${quizTopic.slice(0, 40)}`);
  };

  const handlePrefillCourseFromSources = () => {
    if (selectedSources.length === 0) {
      setApiError('Cochez au moins une source à gauche pour la charger dans le résumeur.');
      return;
    }
    setApiError('');
    setCourseTitle(selectedSources.map((s) => s.title).join(' + ').slice(0, 120));
    setCourseContent(
      selectedSources
        .map((s) => `# ${s.title}\n${s.content}`)
        .join('\n\n')
        .slice(0, 10000)
    );
  };

  const handleSaveCourseAsSource = () => {
    const cleanContent = courseContent.trim();
    if (cleanContent.length < 30) {
      setApiError('Saisissez d’abord votre texte de cours avant de l’ajouter aux sources.');
      return;
    }
    setApiError('');
    const title = (courseTitle.trim() || 'Cours collé pour résumé vocal').slice(0, 100);
    const next: NotebookSource = {
      id: `course-${Date.now()}`,
      title,
      origin: 'Cours importé',
      content: cleanContent.slice(0, 8000),
      wordCount: cleanContent.split(/\s+/).length,
      selected: true,
    };
    onUpdateSources([next, ...sources]);
  };

  const handleExplainCourseVoice = async () => {
    const effectiveInput =
      courseContent.trim() ||
      selectedSources.map((s) => `# ${s.title}\n${s.content}`).join('\n\n');
    const check = validateCourseInput(effectiveInput);
    if (!check.ok) {
      setApiError(check.error);
      return;
    }
    setApiError('');
    setExplainLoading(true);
    try {
      const res = await fetch('/api/ai/course-explain-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: courseTitle.trim(),
          content: courseContent.trim(),
          gradeLevel: explainGrade,
          subjectLabel: explainSubject,
          voiceMode,
          style: explainStyle,
          sources: selectedSources.map((s) => ({ id: s.id, title: s.title, content: s.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        setApiError(data.error || 'Impossible de résumer et générer l’explication vocale.');
        return;
      }
      const mime = data.mimeType || 'audio/wav';
      const slug = (data.analysis?.title || 'resume-cours')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'resume-cours';
      setVoiceExplainResult({
        analysis: data.analysis,
        voiceMode: data.voiceMode || voiceMode,
        audioSrc: `data:${mime};base64,${data.audioBase64}`,
        fileSlug: slug,
      });
      onAwardXp?.(20, 'Résumé texte + vocal généré');
    } catch {
      setApiError('Erreur réseau lors de la génération du résumé vocal.');
    } finally {
      setExplainLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="rounded-xl border border-[#E2E6ED] bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Studio IA
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              Révisez avec vos sources, cartes mentales et résumés audio
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed max-w-2xl">
              Importez des fiches ou vos propres notes pour générer des résumés, des cartes mentales et des podcasts audio.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'voice_explainer', label: 'Résumer & Expliquer (Texte + Vocal)', icon: Volume2 },
                { id: 'chat', label: 'Tuteur & Q&A sourcé', icon: Sparkles },
                { id: 'deliverables', label: 'Studio (Synthèse, Carte mentale, Audio)', icon: Network },
                { id: 'quiz', label: 'Générateur de Quiz IA', icon: HelpCircle },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-[#475569] border-[#E2E6ED] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="lg:col-span-4 min-h-[180px] bg-[#F1F5F9]">
          <img
            src={NOTEBOOK_STUDIO_IMAGE}
            alt="Carnet de recherche et Studio IA EduGui"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {apiError && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          {apiError}
        </div>
      )}

      {/* Workspace Grid: Sources Left (4 cols) | Main Studio Right (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Source Manager Panel */}
        <aside className="lg:col-span-4 rounded-xl border border-[#E2E6ED] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Sources du cahier</h2>
              <p className="text-xs text-[#64748B]">
                {selectedSources.length} sélectionnée{selectedSources.length > 1 ? 's' : ''} sur{' '}
                {sources.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSource((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter
            </button>
          </div>

          {/* Import from programme or file */}
          <div className="space-y-2">
            <select
              aria-label="Importer une fiche du programme"
              value={importChoice}
              onChange={(e) => handleQuickImport(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2E6ED] bg-[#F8FAFC] text-[#0F172A]"
            >
              <option value="">Importer une fiche (Guinée ou Tech)...</option>
              <optgroup label="Programme Collège Guinée (7e–10e)">
                {LESSONS.map((l) => (
                  <option key={l.id} value={`lesson:${l.id}`}>
                    {l.gradeLevel} · {l.title}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Filières Tech & IA">
                {TECH_TRACKS.map((t) => (
                  <option key={t.id} value={`tech:${t.id}`}>
                    Tech · {t.title}
                  </option>
                ))}
              </optgroup>
            </select>

            <label className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-dashed border-[#CBD5E1] text-[#475569] hover:border-[#1D4ED8] hover:text-[#1D4ED8] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Importer un fichier (.txt, .md, .csv)
              <input type="file" accept=".txt,.md,.csv" onChange={handleFileUpload} className="sr-only" />
            </label>
          </div>

          {showAddSource && (
            <div className="rounded-lg border border-[#E2E6ED] bg-[#F8FAFC] p-3 space-y-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Titre de la source (ex. Notes sur Samory Touré)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2E6ED] bg-white"
              />
              <textarea
                rows={4}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Collez ici votre cours, résumé ou texte à analyser..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2E6ED] bg-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddSource(false)}
                  className="px-3 py-1.5 text-xs text-[#64748B]"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleAddTextSource}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          )}

          {/* Sources list */}
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {sources.map((src, idx) => (
              <div
                key={src.id}
                className={`rounded-lg border p-3 transition-colors ${
                  src.selected ? 'border-[#1D4ED8]/40 bg-[#EFF6FF]/40' : 'border-[#E2E6ED] bg-white'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={src.selected}
                    onChange={() => handleToggleSource(src.id)}
                    aria-label={`Sélectionner ${src.title}`}
                    className="mt-1 accent-[#1D4ED8]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
                        [S{idx + 1}]
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSource(src.id)}
                        aria-label={`Supprimer ${src.title}`}
                        className="text-[#94A3B8] hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs font-semibold text-[#0F172A] truncate">{src.title}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {src.origin} · {src.wordCount} mots
                    </p>
                  </div>
                </div>
              </div>
            ))}
            {sources.length === 0 && (
              <p className="text-xs text-[#64748B] text-center py-6">
                Aucune source pour l’instant. Importez une fiche ou collez un texte.
              </p>
            )}
          </div>
        </aside>

        {/* Right Main Studio Area */}
        <section className="lg:col-span-8 space-y-6">
          {activeTab === 'voice_explainer' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Résumeur &amp; Explicateur de cours (Texte + Vocal)</span>
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold text-[#0F172A]">
                      Collez un cours et recevez une fiche claire + sa version audio
                    </h2>
                    <p className="text-xs text-[#64748B] mt-1">
                      Résumez votre cours en points clés et écoutez sa version audio.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrefillCourseFromSources}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap"
                  >
                    Remplir avec mes {selectedSources.length} source{selectedSources.length > 1 ? 's' : ''}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="explain-title" className="text-xs font-semibold text-[#0F172A]">
                      Titre du chapitre (optionnel)
                    </label>
                    <input
                      id="explain-title"
                      type="text"
                      value={courseTitle}
                      onChange={(e) => setCourseTitle(e.target.value)}
                      placeholder="Ex. La loi d’Ohm, L’indépendance de la Guinée..."
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label htmlFor="explain-grade" className="text-xs font-semibold text-[#0F172A]">
                        Classe
                      </label>
                      <select
                        id="explain-grade"
                        value={explainGrade}
                        onChange={(e) => setExplainGrade(e.target.value as GradeLevel)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      >
                        {GRADE_LEVELS.map((g) => (
                          <option key={g} value={g}>
                            {GRADE_LABELS[g]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="explain-subject" className="text-xs font-semibold text-[#0F172A]">
                        Matière
                      </label>
                      <select
                        id="explain-subject"
                        value={explainSubject}
                        onChange={(e) => setExplainSubject(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      >
                        <option value="Programme Collège Guinée">Général</option>
                        {SUBJECTS.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.shortName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="explain-content" className="text-xs font-semibold text-[#0F172A]">
                      Texte du cours à résumer et expliquer
                    </label>
                    <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      {courseContent.trim().length} caractères
                    </span>
                  </div>
                  <textarea
                    id="explain-content"
                    rows={6}
                    value={courseContent}
                    onChange={(e) => setCourseContent(e.target.value)}
                    placeholder="Collez ici le texte de votre cahier, d’une fiche de révision ou d’un cours à résumer et écouter..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#0F172A] block">Style d’explication</span>
                    <div className="flex gap-2">
                      {(
                        [
                          { id: 'clear', label: 'Clair & rapide' },
                          { id: 'detailed', label: 'Approfondi + exemples' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setExplainStyle(opt.id)}
                          className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                            explainStyle === opt.id
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-[#F8FAFC] text-[#475569] border-[#E2E6ED]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#0F172A] block">Format vocal</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setVoiceMode('single')}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                          voiceMode === 'single'
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-[#F8FAFC] text-[#475569] border-[#E2E6ED]'
                        }`}
                      >
                        <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Voix professeur</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoiceMode('dialogue')}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                          voiceMode === 'dialogue'
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-[#F8FAFC] text-[#475569] border-[#E2E6ED]'
                        }`}
                      >
                        <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Podcast 2 voix</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E6ED]">
                  <button
                    type="button"
                    onClick={handleSaveCourseAsSource}
                    className="px-3.5 py-2 text-xs font-medium text-[#475569] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0]"
                  >
                    Enregistrer comme source
                  </button>
                  <button
                    type="button"
                    disabled={explainLoading}
                    onClick={() => void handleExplainCourseVoice()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    {explainLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {explainLoading
                        ? 'Synthèse texte et audio en cours...'
                        : 'Résumer et expliquer (Texte + Vocal)'}
                    </span>
                  </button>
                </div>
              </div>

              {voiceExplainResult && (
                <div className="rounded-xl border border-[#BFDBFE] bg-white p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6ED] pb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                        {voiceExplainResult.voiceMode === 'dialogue'
                          ? 'Podcast explicatif 2 voix (Mamadou & Aïssatou)'
                          : 'Explication vocale professeur'}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#0F172A]">
                        {voiceExplainResult.analysis.title}
                      </h3>
                    </div>
                    <a
                      href={voiceExplainResult.audioSrc}
                      download={`${voiceExplainResult.fileSlug}.wav`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Télécharger l’audio</span>
                    </a>
                  </div>

                  <audio controls src={voiceExplainResult.audioSrc} className="w-full" />

                  <div className="rounded-lg bg-[#EFF6FF]/60 border border-[#BFDBFE] p-4 space-y-1">
                    <p className="text-xs font-bold text-[#1E3A8A]">Résumé rapide</p>
                    <p className="text-sm text-[#0F172A] leading-relaxed">
                      {voiceExplainResult.analysis.tldr}
                    </p>
                  </div>

                  {voiceExplainResult.analysis.keyPoints.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-[#0F172A]">Points clés à retenir</h4>
                      <ul className="space-y-1.5 text-sm text-[#334155] list-disc list-inside">
                        {voiceExplainResult.analysis.keyPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-[#0F172A]">Explication détaillée</h4>
                    <div className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg p-4">
                      {voiceExplainResult.analysis.detailedExplanation}
                    </div>
                  </div>

                  {voiceExplainResult.analysis.examTips.length > 0 && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 space-y-1.5">
                      <h4 className="text-xs font-bold text-amber-950">
                        Conseils &amp; règles d’examen (BEPC / Entrée en 7e)
                      </h4>
                      <ul className="space-y-1 text-xs text-amber-900 list-disc list-inside">
                        {voiceExplainResult.analysis.examTips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <details className="rounded-lg border border-[#E2E6ED] p-4 bg-[#F8FAFC]">
                    <summary className="text-xs font-semibold text-[#0F172A] cursor-pointer">
                      Lire la transcription vocale complète
                    </summary>
                    <div className="mt-3 space-y-2 text-xs text-[#334155] leading-relaxed">
                      {voiceExplainResult.voiceMode === 'dialogue' &&
                      voiceExplainResult.analysis.dialogueTurns.length > 0 ? (
                        voiceExplainResult.analysis.dialogueTurns.map((turn, idx) => (
                          <p key={idx}>
                            <strong className="text-[#0F172A]">{turn.speaker} :</strong> {turn.line}
                          </p>
                        ))
                      ) : (
                        <p className="whitespace-pre-wrap">
                          {voiceExplainResult.analysis.spokenScript}
                        </p>
                      )}
                    </div>
                  </details>
                </div>
              )}
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6ED] pb-4">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'notebook', label: 'Selon mes sources' },
                      { id: 'tutor', label: 'Tuteur pédagogique libre' },
                      { id: 'essay_check', label: 'Correcteur de rédaction' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTutorMode(m.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                        tutorMode === m.id
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-[#475569] border-[#E2E6ED]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Matière ciblée"
                  value={subjectLabel}
                  onChange={(e) => setSubjectLabel(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#E2E6ED] bg-[#F8FAFC]"
                >
                  <option value="Programme Collège Guinée">Toutes matières</option>
                  <option value="Mathématiques BEPC">Mathématiques</option>
                  <option value="Physique-Chimie">Physique-Chimie</option>
                  <option value="Biologie">Biologie</option>
                  <option value="Histoire-Géographie & ECM">Histoire-Géo & ECM</option>
                  <option value="Français & Rédaction">Français</option>
                  <option value="Anglais">Anglais</option>
                  <option value="Informatique & Tech">Tech & IA</option>
                </select>
              </div>

              {/* Conversation */}
              <div className="min-h-[280px] max-h-[420px] overflow-y-auto space-y-4 pr-1">
                {messages.length === 0 ? (
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E6ED] p-5 space-y-3">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      Exemples de questions à poser :
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        'Résume les points essentiels de mes sources pour le BEPC.',
                        'Explique la Charte de Kouroukan Fouga et ses valeurs en [S1].',
                        'Corrige mon paragraphe : « En 1958, la Guinée a dit non au référendum... »',
                        'Donne-moi un exemple de calcul avec la loi d’Ohm.',
                      ].map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => setPromptInput(suggestion)}
                          className="text-left p-3 text-xs text-[#475569] rounded-lg border border-[#E2E6ED] bg-white hover:border-[#1D4ED8] hover:text-[#0F172A]"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl p-4 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#0F172A] ml-6'
                          : 'bg-[#F8FAFC] border border-[#E2E6ED] text-[#1E293B] mr-4'
                      }`}
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
                        {msg.role === 'user' ? 'Vous' : 'Assistant EduGui'}
                      </p>
                      <div className="whitespace-pre-wrap">{msg.text}</div>
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[#E2E6ED] flex flex-wrap gap-2">
                          {msg.citations.map((c) => (
                            <span
                              key={c.tag}
                              className="text-[11px] font-mono text-[#1D4ED8] bg-white border border-[#BFDBFE] rounded px-2 py-0.5"
                            >
                              [{c.tag}] {c.title}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Input bar */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E2E6ED]">
                <textarea
                  rows={2}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder={
                    tutorMode === 'essay_check'
                      ? 'Collez votre rédaction ou réponse libre pour obtenir une correction sur 20...'
                      : 'Posez une question sur vos sources ou un chapitre du programme...'
                  }
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-[#CBD5E1] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() => void handleSendChat()}
                  disabled={chatLoading || !promptInput.trim()}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  {chatLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  Envoyer
                </button>
              </div>
            </div>
          )}

          {activeTab === 'deliverables' && (
            <div className="space-y-6">
              {/* Studio Action Grid */}
              <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    Outils Studio à partir de vos {selectedSources.length} source
                    {selectedSources.length > 1 ? 's' : ''}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Générez des documents de révision structurés, une carte mentale visuelle ou un
                    podcast audio à deux voix.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <button
                    type="button"
                    disabled={deliverableLoading !== null}
                    onClick={() => void handleGenerateDeliverable('briefing')}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] text-left bg-[#F8FAFC]"
                  >
                    {deliverableLoading === 'briefing' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <FileText className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Note de synthèse</p>
                      <p className="text-[11px] text-[#64748B]">Points clés avec citations</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={deliverableLoading !== null}
                    onClick={() => void handleGenerateDeliverable('study_guide')}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] text-left bg-[#F8FAFC]"
                  >
                    {deliverableLoading === 'study_guide' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Guide d’étude BEPC</p>
                      <p className="text-[11px] text-[#64748B]">Notions, formules & sujets</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={deliverableLoading !== null}
                    onClick={() => void handleGenerateDeliverable('faq')}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] text-left bg-[#F8FAFC]"
                  >
                    {deliverableLoading === 'faq' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <HelpCircle className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">FAQ de révision</p>
                      <p className="text-[11px] text-[#64748B]">5 questions fréquentes</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={deliverableLoading !== null}
                    onClick={() => void handleGenerateDeliverable('mindmap')}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] text-left bg-[#F8FAFC]"
                  >
                    {deliverableLoading === 'mindmap' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <Network className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Carte mentale</p>
                      <p className="text-[11px] text-[#64748B]">Arbre visuel des notions</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={deliverableLoading !== null}
                    onClick={() => void handleGenerateDeliverable('flashcards')}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] text-left bg-[#F8FAFC]"
                  >
                    {deliverableLoading === 'flashcards' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <Layers className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Flashcards IA (8 cartes)</p>
                      <p className="text-[11px] text-[#64748B]">Importables dans Révisions</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={deliverableLoading !== null}
                    onClick={() => void handleGenerateDeliverable('timeline')}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] text-left bg-[#F8FAFC]"
                  >
                    {deliverableLoading === 'timeline' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <CalendarClock className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Chronologie des sources</p>
                      <p className="text-[11px] text-[#64748B]">Repères & étapes citées</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={deliverableLoading !== null}
                    onClick={() => void handleGenerateDeliverable('action_plan')}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E6ED] hover:border-[#1D4ED8] text-left bg-[#F8FAFC]"
                  >
                    {deliverableLoading === 'action_plan' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <ListChecks className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Plan de révision 5 jours</p>
                      <p className="text-[11px] text-[#64748B]">Feuille de route BEPC</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={audioLoading}
                    onClick={() => void handleGenerateAudioOverview()}
                    className="sm:col-span-2 lg:col-span-3 flex items-center gap-3 p-3.5 rounded-lg border border-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-left"
                  >
                    {audioLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                    ) : (
                      <Headphones className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        Podcast audio (2 voix)
                      </p>
                      <p className="text-[11px] text-[#475569]">
                        Génère un dialogue audio à écouter et sa transcription
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Audio Overview Output */}
              {audioOverview && (
                <div className="rounded-xl border border-[#BFDBFE] bg-white p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#0F172A]">
                      {audioOverview.title}
                    </h3>
                    <span className="text-xs font-mono text-[#1D4ED8]">Audio 2 voix</span>
                  </div>
                  <audio controls src={audioOverview.audioSrc} className="w-full" />
                  <div className="space-y-2 pt-2 border-t border-[#E2E6ED]">
                    {audioOverview.turns.map((t, i) => (
                      <p key={i} className="text-xs text-[#334155] leading-relaxed">
                        <strong className="text-[#0F172A]">{t.speaker} :</strong> {t.line}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Studio Generated Flashcards Deck */}
              {studioFlashcards.length > 0 && (
                <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0F172A]">
                        Flashcards générées depuis vos sources ({studioFlashcards.length})
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Carte {(studioCardIdx % studioFlashcards.length) + 1} / {studioFlashcards.length}
                      </p>
                    </div>
                    {onImportFlashcardsToRevisions && (
                      <button
                        type="button"
                        onClick={() => {
                          onImportFlashcardsToRevisions(studioFlashcards);
                          setCardsImportedToast(true);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                          cardsImportedToast
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {cardsImportedToast
                            ? 'Ajoutées à vos Révisions !'
                            : 'Importer dans mes Révisions'}
                        </span>
                      </button>
                    )}
                  </div>

                  {(() => {
                    const card = studioFlashcards[studioCardIdx % studioFlashcards.length];
                    return (
                      <button
                        type="button"
                        onClick={() => setStudioCardFlipped((v) => !v)}
                        className="w-full min-h-[168px] rounded-xl border border-[#E2E6ED] bg-[#F8FAFC] p-6 text-center flex flex-col items-center justify-center gap-3 hover:border-[#1D4ED8] transition-colors"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                          {studioCardFlipped ? 'Réponse' : 'Question / Notion'}
                        </span>
                        <p className="text-base font-semibold text-[#0F172A] leading-relaxed max-w-xl">
                          {studioCardFlipped ? card.back : card.front}
                        </p>
                        {studioCardFlipped && card.formula && (
                          <span className="px-3 py-1 rounded-md bg-white border border-[#E2E6ED] font-mono text-xs text-[#1D4ED8]">
                            {card.formula}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#1D4ED8]">
                          <RotateCw className="w-3 h-3" />
                          Cliquer pour retourner
                        </span>
                      </button>
                    );
                  })()}

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStudioCardFlipped(false);
                        setStudioCardIdx(
                          (prev) => (prev - 1 + studioFlashcards.length) % studioFlashcards.length
                        );
                      }}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E6ED] bg-white hover:bg-[#F8FAFC]"
                    >
                      Précédente
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStudioCardFlipped(false);
                        setStudioCardIdx((prev) => (prev + 1) % studioFlashcards.length);
                      }}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E6ED] bg-white hover:bg-[#F8FAFC]"
                    >
                      Suivante
                    </button>
                  </div>
                </div>
              )}

              {/* Studio Timeline Output */}
              {studioTimeline && studioTimeline.events && studioTimeline.events.length > 0 && (
                <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-4">
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    {studioTimeline.title || 'Chronologie & repères des sources'}
                  </h3>
                  <ol className="space-y-3 border-l-2 border-[#BFDBFE] pl-4">
                    {studioTimeline.events.map((ev, idx) => (
                      <li key={idx} className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#1D4ED8] bg-[#EFF6FF] px-2 py-0.5 rounded">
                            {ev.period}
                          </span>
                          <span className="font-semibold text-[#0F172A]">{ev.title}</span>
                          <span className="font-mono text-[11px] text-[#64748B]">{ev.citation}</span>
                        </div>
                        <p className="text-xs text-[#475569] leading-relaxed">{ev.summary}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Studio 5-Day Action Plan Output */}
              {studioActionPlan && studioActionPlan.days && studioActionPlan.days.length > 0 && (
                <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A]">
                      {studioActionPlan.title || 'Plan de révision 5 jours'}
                    </h3>
                    {studioActionPlan.priorityAlert && (
                      <p className="mt-1 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        Point clé : {studioActionPlan.priorityAlert}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {studioActionPlan.days.map((day, idx) => (
                      <div key={idx} className="rounded-lg border border-[#E2E6ED] bg-[#F8FAFC] p-4 space-y-2">
                        <p className="text-xs font-bold text-[#1D4ED8]">
                          {day.dayLabel} · {day.focus}
                        </p>
                        <ul className="space-y-1 text-xs text-[#334155] list-disc pl-4">
                          {day.tasks.map((task, tIdx) => (
                            <li key={tIdx}>{task}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive SVG Mindmap Output */}
              {mindmapData && mindmapData.branches && (
                <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-4">
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    Carte mentale : {mindmapData.centralTopic}
                  </h3>
                  <div className="overflow-x-auto">
                    <svg
                      viewBox="0 0 760 360"
                      className="w-full min-w-[620px] h-auto bg-[#F8FAFC] rounded-lg border border-[#E2E6ED]"
                    >
                      {mindmapData.branches.slice(0, 6).map((branch, idx, arr) => {
                        const isLeft = idx % 2 === 0;
                        const row = Math.floor(idx / 2);
                        const rowsTotal = Math.ceil(arr.length / 2);
                        const y = 60 + ((row + 0.5) * 240) / Math.max(1, rowsTotal);
                        const bx = isLeft ? 150 : 610;
                        return (
                          <g key={idx}>
                            <path
                              d={`M 380 180 C ${isLeft ? 290 : 470} 180, ${isLeft ? 240 : 520} ${y}, ${bx} ${y}`}
                              fill="none"
                              stroke="#94A3B8"
                              strokeWidth="2"
                            />
                            <rect
                              x={bx - 125}
                              y={y - 24}
                              width="250"
                              height="48"
                              rx="8"
                              fill="#FFFFFF"
                              stroke="#1D4ED8"
                              strokeWidth="1.5"
                            />
                            <text
                              x={bx}
                              y={y - 3}
                              textAnchor="middle"
                              className="fill-[#0F172A] text-[12px] font-bold"
                            >
                              {branch.title.slice(0, 32)}
                            </text>
                            <text
                              x={bx}
                              y={y + 13}
                              textAnchor="middle"
                              className="fill-[#64748B] text-[10px]"
                            >
                              {(branch.subtopics[0] || branch.summary).slice(0, 36)}
                            </text>
                          </g>
                        );
                      })}
                      <rect
                        x="285"
                        y="152"
                        width="190"
                        height="56"
                        rx="10"
                        fill="#1D4ED8"
                      />
                      <text
                        x="380"
                        y="184"
                        textAnchor="middle"
                        className="fill-white text-[13px] font-bold"
                      >
                        {mindmapData.centralTopic.slice(0, 26)}
                      </text>
                    </svg>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {mindmapData.branches.map((b, i) => (
                      <div key={i} className="rounded-lg border border-[#E2E6ED] p-3 space-y-1">
                        <p className="text-xs font-bold text-[#0F172A]">{b.title}</p>
                        <p className="text-xs text-[#475569]">{b.summary}</p>
                        <ul className="text-[11px] text-[#64748B] list-disc pl-4">
                          {b.subtopics.map((sub, j) => (
                            <li key={j}>{sub}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FAQ Output */}
              {faqItems.length > 0 && (
                <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-3">
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">FAQ de révision</h3>
                  {faqItems.map((item, idx) => (
                    <div key={idx} className="rounded-lg border border-[#E2E6ED] p-4 space-y-1">
                      <p className="text-sm font-semibold text-[#0F172A]">{item.question}</p>
                      <p className="text-xs text-[#475569] leading-relaxed">{item.answer}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Briefing Output */}
              {briefingText && (
                <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-2">
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">Note de synthèse</h3>
                  <div className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
                    {briefingText}
                  </div>
                </div>
              )}

              {/* Study Guide Output */}
              {studyGuideText && (
                <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-2">
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    Guide d’étude BEPC
                  </h3>
                  <div className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
                    {studyGuideText}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'quiz' && (
            <div className="rounded-xl border border-[#E2E6ED] bg-white p-6 space-y-6">
              <div className="space-y-2">
                <h2 className="font-display text-xl font-bold text-[#0F172A]">
                  Générateur de Quiz IA sur mesure
                </h2>
                <p className="text-xs text-[#64748B]">
                  Créez instantanément un QCM inédit à partir de vos sources sélectionnées ou de
                  n’importe quel thème du programme guinéen / Tech.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={quizTopic}
                  onChange={(e) => setQuizTopic(e.target.value)}
                  placeholder="Sujet du quiz (ex. Théorème de Thalès, Paludisme, Injection SQL...)"
                  className="sm:col-span-6 px-3.5 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                />
                <select
                  aria-label="Classe"
                  value={quizGrade}
                  onChange={(e) => setQuizGrade(e.target.value as GradeLevel)}
                  className="sm:col-span-3 px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      {GRADE_LABELS[g]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Nombre de questions"
                  value={quizCount}
                  onChange={(e) => setQuizCount(Number(e.target.value))}
                  className="sm:col-span-3 px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                >
                  <option value={3}>3 questions</option>
                  <option value={5}>5 questions</option>
                  <option value={8}>8 questions</option>
                </select>
              </div>

              <button
                type="button"
                disabled={quizLoading}
                onClick={() => void handleGenerateCustomQuiz()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                {quizLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Générer le quiz
              </button>

              {generatedQuiz.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-[#E2E6ED]">
                  {generatedQuiz.map((q, qIdx) => {
                    const selected = quizAnswers[qIdx];
                    return (
                      <div
                        key={qIdx}
                        className="rounded-lg border border-[#E2E6ED] bg-[#F8FAFC] p-4 space-y-3"
                      >
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.choices.map((c, cIdx) => {
                            const isSelected = selected === cIdx;
                            const isCorrect = quizSubmitted && cIdx === q.correctIndex;
                            const isWrong = quizSubmitted && isSelected && cIdx !== q.correctIndex;
                            return (
                              <button
                                key={cIdx}
                                type="button"
                                disabled={quizSubmitted}
                                onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: cIdx }))}
                                className={`p-2.5 text-left text-xs rounded-lg border transition-colors ${
                                  isCorrect
                                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
                                    : isWrong
                                    ? 'bg-rose-50 border-rose-500 text-rose-900'
                                    : isSelected
                                    ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                                    : 'bg-white border-[#E2E6ED] text-[#334155]'
                                }`}
                              >
                                {c}
                              </button>
                            );
                          })}
                        </div>
                        {quizSubmitted && (
                          <p className="text-xs text-[#475569] bg-white rounded p-2.5 border border-[#E2E6ED]">
                            <strong>Explication :</strong> {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {!quizSubmitted ? (
                    <button
                      type="button"
                      onClick={handleSubmitCustomQuiz}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Corriger mon quiz
                    </button>
                  ) : (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-900">
                      Score :{' '}
                      {
                        generatedQuiz.filter((q, idx) => quizAnswers[idx] === q.correctIndex)
                          .length
                      }{' '}
                      / {generatedQuiz.length} bonnes réponses !
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
