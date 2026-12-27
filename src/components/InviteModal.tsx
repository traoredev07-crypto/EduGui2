import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Share2, UserPlus, X } from 'lucide-react';
import { buildInviteUrl } from '../utils/learning';

export interface InviteTarget {
  kind: 'app' | 'contest' | 'challenge' | 'group';
  code?: string;
  label?: string;
}

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
  userCode: string;
  displayName: string;
  initialTarget?: InviteTarget;
}

export function InviteModal({
  open,
  onClose,
  userCode,
  displayName,
  initialTarget,
}: InviteModalProps) {
  const [kind, setKind] = useState<InviteTarget['kind']>(initialTarget?.kind || 'app');
  const [customCode, setCustomCode] = useState<string>(initialTarget?.code || '');
  const [copiedField, setCopiedField] = useState<'link' | 'msg' | null>(null);

  useEffect(() => {
    if (!open) return;
    setKind(initialTarget?.kind || 'app');
    setCustomCode(initialTarget?.code || '');
    setCopiedField(null);
  }, [open, initialTarget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://edugui.app';

  const cleanCode = customCode.trim().replace(/[^a-zA-Z0-9_-]/g, '');

  const inviteUrl = useMemo(() => {
    const params: {
      invite?: string;
      contest?: string;
      challenge?: string;
      group?: string;
    } = { invite: userCode };

    if (kind === 'contest' && cleanCode) params.contest = cleanCode;
    if (kind === 'challenge' && cleanCode) params.challenge = cleanCode;
    if (kind === 'group' && cleanCode) params.group = cleanCode;

    return buildInviteUrl(origin, params);
  }, [origin, userCode, kind, cleanCode]);

  const inviteMessage = useMemo(() => {
    const sender = displayName || 'Un camarade';
    if (kind === 'contest') {
      const label = initialTarget?.label || cleanCode || 'notre concours BEPC';
      return `${sender} t'invite au concours « ${label} » sur EduGui (programme Guinée 7e–10e). Rejoins avec ce lien : ${inviteUrl}`;
    }
    if (kind === 'challenge') {
      return `${sender} te défie en duel 1v1 sur EduGui !${
        cleanCode ? ` Code : ${cleanCode}.` : ''
      } Rejoins la partie : ${inviteUrl}`;
    }
    if (kind === 'group') {
      return `${sender} t'invite dans son groupe de classe sur EduGui.${
        cleanCode ? ` Code : ${cleanCode}.` : ''
      } Rejoins le classement : ${inviteUrl}`;
    }
    return `${sender} t'invite sur EduGui : fiches 7e–10e (programme guinéen), quiz BEPC, Tech & Langues. Utilise mon code parrain ${userCode} à l'inscription : ${inviteUrl}`;
  }, [displayName, kind, initialTarget?.label, cleanCode, inviteUrl, userCode]);

  if (!open) return null;

  const copyText = async (text: string, field: 'link' | 'msg') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: 'Invitation EduGui',
        text: inviteMessage,
        url: inviteUrl,
      });
    } catch {
      // Share sheet cancelled
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(inviteMessage)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-7 space-y-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <div>
              <h2 id="invite-modal-title" className="font-display text-xl font-semibold text-[#0F172A]">
                Inviter des amis ou sa classe
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Ton code parrain :{' '}
                <span className="font-mono font-semibold text-[#0F172A]">{userCode}</span> ·{' '}
                <span className="font-semibold text-emerald-700">+50 XP par ami inscrit</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d'invitation"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-lg"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#F1F5F9] rounded-lg">
          {(
            [
              { id: 'app', label: 'Application' },
              { id: 'contest', label: 'Concours' },
              { id: 'challenge', label: 'Défi 1v1' },
              { id: 'group', label: 'Groupe' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                kind === item.id
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {kind !== 'app' && (
          <div className="space-y-1.5">
            <label htmlFor="invite-code-input" className="block text-xs font-semibold text-[#0F172A]">
              {kind === 'contest'
                ? 'Code ou identifiant du concours'
                : kind === 'challenge'
                ? 'Code du duel (ex : CAP-4829)'
                : 'Code du groupe de classe (ex : GRP-4F9K)'}
            </label>
            <input
              id="invite-code-input"
              type="text"
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value)}
              placeholder={
                kind === 'contest'
                  ? 'CONC-XXXX ou bepc-blanc-guinee'
                  : kind === 'challenge'
                  ? 'CAP-XXXX'
                  : 'GRP-XXXX'
              }
              className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#0F172A]">Lien d’invitation direct</p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              aria-label="Lien d'invitation"
              value={inviteUrl}
              className="flex-1 px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#334155]"
            />
            <button
              type="button"
              onClick={() => void copyText(inviteUrl, 'link')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] shrink-0"
            >
              {copiedField === 'link' ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copié</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copier</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#0F172A]">Message prêt à envoyer</p>
          <textarea
            readOnly
            rows={3}
            aria-label="Message d'invitation"
            value={inviteMessage}
            className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#334155] leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyText(inviteMessage, 'msg')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0]"
            >
              {copiedField === 'msg' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Message copié</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copier le message</span>
                </>
              )}
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0D9488]"
            >
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>

            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-blue-100"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Partager</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
