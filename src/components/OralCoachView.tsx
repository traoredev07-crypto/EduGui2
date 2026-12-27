import { useMemo, useState } from 'react';
import { CheckCircle2, Mic, MicOff, Volume2 } from 'lucide-react';
import { LANGUAGE_COURSES } from '../data/languages';
import { scorePronunciation, type PronunciationEvaluation } from '../utils/pronunciation';

interface OralCoachViewProps {
  onAwardOralXp: (xp: number, title: string) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface OralPromptItem {
  id: string;
  languageName: string;
  speechLang: string;
  phrase: string;
  meaning: string;
}

const FRENCH_BEPC_ORAL_PROMPTS: OralPromptItem[] = [
  {
    id: 'fr-oral-1',
    languageName: 'Français (Oral BEPC)',
    speechLang: 'fr-FR',
    phrase: 'La réussite scolaire repose sur la régularité et l’esprit critique.',
    meaning: 'Phrase d’éloquence et d’articulation claire pour l’exposé oral.',
  },
  {
    id: 'fr-oral-2',
    languageName: 'Français (Oral BEPC)',
    speechLang: 'fr-FR',
    phrase: 'La Guinée possède des ressources hydrauliques majeures au Fouta-Djalon.',
    meaning: 'Phrase géographique — articulation des liaisons et noms propres.',
  },
];

export function OralCoachView({ onAwardOralXp }: OralCoachViewProps) {
  const allPrompts = useMemo(() => {
    const items: Array<{ key: string; label: string; speechLang: string; phrase: string; meaning: string }> = [
      ...FRENCH_BEPC_ORAL_PROMPTS.map((p) => ({
        key: p.id,
        label: p.languageName,
        speechLang: p.speechLang,
        phrase: p.phrase,
        meaning: p.meaning,
      })),
    ];

    for (const course of LANGUAGE_COURSES) {
      const sample = course.vocabulary[0];
      if (sample) {
        items.push({
          key: `lang-${course.id}`,
          label: course.name,
          speechLang: course.speechLang || 'fr-FR',
          phrase: sample.phrase,
          meaning: `${sample.meaning} — ${sample.usage}`,
        });
      }
    }
    return items;
  }, []);

  const [selectedKey, setSelectedKey] = useState(allPrompts[0]?.key || '');
  const [spokenText, setSpokenText] = useState('');
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState('');
  const [result, setResult] = useState<PronunciationEvaluation | null>(null);
  const [awardedKeys, setAwardedKeys] = useState<string[]>([]);

  const currentPrompt =
    allPrompts.find((p) => p.key === selectedKey) || allPrompts[0];

  const hasSpeechRecognition =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const handleListenModel = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setMicNote('Lecture audio indisponible ici.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(currentPrompt.phrase);
    utter.lang = currentPrompt.speechLang;
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const handleStartRecording = () => {
    if (!hasSpeechRecognition) {
      setMicNote(
        'Micro indisponible ici. Saisissez votre phrase ci-dessous pour la vérifier.'
      );
      return;
    }
    const Ctor = (
      window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      }
    ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .webkitSpeechRecognition;

    if (!Ctor) return;
    setMicNote('');
    const rec = new Ctor();
    rec.lang = currentPrompt.speechLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setSpokenText(transcript);
      evaluateText(transcript);
    };
    rec.onerror = () => {
      setListening(false);
      setMicNote('Micro inaccessible ou silencieux. Vous pouvez saisir le texte manuellement.');
    };
    rec.onend = () => {
      setListening(false);
    };
    rec.start();
  };

  const evaluateText = (textToCheck: string = spokenText) => {
    const evalRes = scorePronunciation(currentPrompt.phrase, textToCheck);
    setResult(evalRes);
    if (evalRes.accuracyPct >= 70 && !awardedKeys.includes(currentPrompt.key)) {
      setAwardedKeys((prev) => [...prev, currentPrompt.key]);
      onAwardOralXp(20, `Coach oral : ${currentPrompt.label}`);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
          Coach oral interactif · Langues &amp; Élocution BEPC
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Écoutez le modèle audio, répétez au micro et obtenez votre correction.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {allPrompts.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => {
              setSelectedKey(p.key);
              setSpokenText('');
              setResult(null);
              setMicNote('');
            }}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors ${
              p.key === currentPrompt.key
                ? 'bg-[#1D4ED8] text-white font-semibold'
                : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#1D4ED8]">{currentPrompt.label}</p>
          <p className="font-display text-xl sm:text-2xl font-semibold text-[#0F172A] leading-snug">
            « {currentPrompt.phrase} »
          </p>
          <p className="text-xs text-[#64748B]">{currentPrompt.meaning}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleListenModel}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0]"
          >
            <Volume2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>Écouter la prononciation modèle</span>
          </button>

          <button
            type="button"
            onClick={handleStartRecording}
            disabled={listening}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-lg transition-colors ${
              listening ? 'bg-[#B45309]' : 'bg-[#0F766E] hover:bg-[#115E59]'
            }`}
          >
            {listening ? (
              <MicOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Mic className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {listening
                ? 'Écoute en cours...'
                : 'Parler au micro'}
            </span>
          </button>
        </div>

        {micNote && (
          <p className="text-xs text-[#B45309] bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
            {micNote}
          </p>
        )}

        <div className="space-y-2">
          <label htmlFor="oral-transcript" className="block text-xs font-semibold text-[#0F172A]">
            Transcription détectée ou essai saisi
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="oral-transcript"
              type="text"
              value={spokenText}
              onChange={(e) => setSpokenText(e.target.value)}
              placeholder="Tapez ou dictez votre phrase..."
              className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A]"
            />
            <button
              type="button"
              onClick={() => evaluateText(spokenText)}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] whitespace-nowrap"
            >
              Analyser ma prononciation
            </button>
          </div>
        </div>

        {result && (
          <div className="border border-[#E2E6ED] rounded-xl p-5 bg-[#F8FAFC] space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#0F172A]">
                Précision orale : {result.accuracyPct}% ({result.matchedWords}/{result.totalWords} mots)
              </p>
              {result.accuracyPct >= 70 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Validé (+20 XP)
                </span>
              )}
            </div>
            <p className="text-xs text-[#475569]">{result.feedback}</p>
            <div className="flex flex-wrap gap-1.5">
              {result.wordResults.map((w, idx) => (
                <span
                  key={idx}
                  className={`px-2 py-1 text-xs rounded font-medium ${
                    w.matched
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {w.word}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
