import { useEffect, useState } from 'react';
import {
  Sparkles,
  X,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Copy,
  Check,
  BookOpen,
} from 'lucide-react';
import { vibeCheckService } from '@/services/vibeCheckService';
import type { VibeCheckResult } from '@/types/vibeCheck.types';
import { toast } from '@/hooks/useToast';

interface VibeCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUserId: string;
  targetUserName: string;
  targetUserPhoto?: string;
  baselineScore?: number;
  onDraftClause?: (clauseText: string) => void;
}

export function VibeCheckModal({
  isOpen,
  onClose,
  targetUserId,
  targetUserName,
  targetUserPhoto,
  baselineScore,
  onDraftClause,
}: VibeCheckModalProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<VibeCheckResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !targetUserId) {
      setData(null);
      setError(null);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setError(null);

    vibeCheckService
      .getVibeCheck(targetUserId, baselineScore)
      .then((res) => {
        if (isMounted) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          const msg = err.response?.data?.message || err.message || 'Failed to load compatibility vibe check';
          setError(msg);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, targetUserId, baselineScore]);

  if (!isOpen) return null;

  const handleCopyClause = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Clause copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    if (score >= 75) return 'text-sky-600 bg-sky-50 border-sky-200';
    if (score >= 65) return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-rose-600 bg-rose-50 border-rose-200';
  };

  const getBadgeColor = (level: string) => {
    switch (level) {
      case 'Exceptional':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'Strong':
        return 'bg-sky-100 text-sky-800 border-sky-300';
      case 'Moderate':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      default:
        return 'bg-rose-100 text-rose-800 border-rose-300';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Header Ambient Glow */}
        <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 h-36 w-80 rounded-full bg-emerald-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -top-16 right-4 h-36 w-60 rounded-full bg-sky-200/40 blur-3xl" />

        {/* Modal Top Bar */}
        <div className="relative z-10 flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-tr from-emerald-500 to-sky-500 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>AI Compatibility Vibe Check</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-900 text-white">
                  Gemini
                </span>
              </h2>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                <span>Living compatibility with</span>
                {targetUserPhoto && (
                  <img
                    src={targetUserPhoto}
                    alt={targetUserName}
                    className="h-4 w-4 rounded-full object-cover border border-slate-200"
                  />
                )}
                <span className="font-semibold text-slate-700">{targetUserName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {loading ? (
            <div className="py-16 text-center space-y-4">
              <div className="relative inline-flex items-center justify-center">
                <div className="h-16 w-16 rounded-full border-4 border-emerald-200 border-t-emerald-600 animate-spin" />
                <Sparkles className="h-6 w-6 text-emerald-600 absolute" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900">
                  Synthesizing Lifestyle Compatibility...
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Gemini is analyzing sleep schedules, cleanliness standards, dietary habits, and house rules.
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="py-12 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Unable to Run Vibe Check</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  vibeCheckService.getVibeCheck(targetUserId, baselineScore).then(setData).catch(err => setError(err.message)).finally(() => setLoading(false));
                }}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span>Retry</span>
              </button>
            </div>
          ) : data ? (
            <>
              {/* Score & Hero Summary Banner */}
              <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-linear-to-br from-white via-slate-50/50 to-emerald-50/20 p-5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-md">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border ${getBadgeColor(data.compatibilityLevel)}`}>
                        {data.compatibilityLevel} Match
                      </span>
                      <span className="text-xs font-bold text-slate-600 truncate">
                        {data.tagline}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {data.summary}
                    </p>
                  </div>

                  {/* Circular Score Gauge */}
                  <div className={`flex flex-col items-center justify-center p-3 rounded-2xl border shadow-xs shrink-0 ${getScoreColor(data.overallScore)}`}>
                    <div className="text-3xl font-black tracking-tight">
                      {data.overallScore}%
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Vibe Index
                    </span>
                  </div>
                </div>
              </div>

              {/* Lifestyle Comparison Matrix */}
              {data.lifestyleComparison && data.lifestyleComparison.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Lifestyle Harmony Matrix
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {data.lifestyleComparison.map((item, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl border p-2.5 transition-all flex flex-col justify-between ${
                          item.match
                            ? 'bg-emerald-50/30 border-emerald-200/70 text-slate-800'
                            : 'bg-slate-50/70 border-slate-200/80 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-[10px] font-bold text-slate-600 truncate uppercase">
                            {item.category}
                          </span>
                          {item.match ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-300 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-800 capitalize truncate">
                          {item.targetValue || 'Flexible'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Harmony Points & Friction Risks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Harmony Points */}
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Harmony Highlights</span>
                  </div>
                  <ul className="space-y-1.5">
                    {data.harmonyPoints.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 leading-snug">
                        <span className="text-emerald-500 font-bold mt-0.5">•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Friction Risks */}
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-amber-800 font-bold text-xs">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>Things to Keep in Mind</span>
                  </div>
                  <ul className="space-y-1.5">
                    {data.frictionRisks.map((risk, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 leading-snug">
                        <span className="text-amber-500 font-bold mt-0.5">•</span>
                        <span>{risk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* AI-Recommended Agreement Clause */}
              {data.recommendedClause && (
                <div className="rounded-2xl border border-slate-200 bg-linear-to-r from-purple-50/30 via-white to-slate-50/30 p-4.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-purple-600" />
                      <span className="text-xs font-bold text-slate-900">
                        Suggested Lease Protection: {data.recommendedClause.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyClause(data.recommendedClause!.plainText)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-lg border border-purple-200 transition-colors cursor-pointer"
                    >
                      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      <span>{copied ? 'Copied' : 'Copy Clause'}</span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 bg-white/80 p-3 rounded-xl border border-slate-100 italic leading-relaxed">
                    &ldquo;{data.recommendedClause.plainText}&rdquo;
                  </p>

                  {onDraftClause && (
                    <button
                      type="button"
                      onClick={() => {
                        onDraftClause(data.recommendedClause!.plainText);
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Use This Clause in Agreement</span>
                    </button>
                  )}
                </div>
              )}

              {/* RAG Grounding Sources */}
              {data.groundingSources && data.groundingSources.length > 0 && (
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <BookOpen className="h-3.5 w-3.5 text-sky-600" />
                      <span>Grounded by Kudai Co-Living Playbooks (RAG)</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {data.groundingSources.map((src) => (
                      <span
                        key={src.slug}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-2xs"
                        title={`Category: ${src.category}`}
                      >
                        <span className="truncate max-w-[220px]">{src.title}</span>
                        <span className="rounded bg-sky-50 text-sky-700 border border-sky-200/70 px-1.5 py-0.2 text-[10px] font-bold">
                          {Math.round(src.similarity * 100)}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 px-6 py-3 bg-slate-50/80 flex items-center justify-between text-[11px] text-slate-400">
          <span>Objective compatibility derived from verified profile surveys.</span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
