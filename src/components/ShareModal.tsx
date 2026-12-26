import { useState } from "react";
import { Check, Copy, Download, FolderArchive, Link2, Loader2, X } from "lucide-react";

interface ShareModalProps {
  shareUrl: string;
  placedCount: number;
  totalGamesCount: number;
  exportingPng: boolean;
  exportingZip: boolean;
  zipProgress: { done: number; total: number } | null;
  onDownloadPng: () => Promise<void>;
  onCopyPng: () => Promise<void>;
  onDownloadZip: () => Promise<void>;
  onClose: () => void;
}

export function ShareModal({
  shareUrl,
  placedCount,
  totalGamesCount,
  exportingPng,
  exportingZip,
  zipProgress,
  onDownloadPng,
  onCopyPng,
  onDownloadZip,
  onClose,
}: ShareModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPng, setCopiedPng] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Fallback
    }
  };

  const handleCopyPngClick = async () => {
    await onCopyPng();
    setCopiedPng(true);
    setTimeout(() => setCopiedPng(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 className="font-display text-lg font-bold text-white">Exporter &amp; Partager</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* PNG Export */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Image PNG haute résolution</h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={exportingPng}
                onClick={onDownloadPng}
                className="flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {exportingPng ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span>Télécharger PNG</span>
              </button>

              <button
                type="button"
                disabled={exportingPng}
                onClick={handleCopyPngClick}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {copiedPng ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                <span>{copiedPng ? "Copié !" : "Copier pour Discord"}</span>
              </button>
            </div>
          </div>

          {/* Shareable Link */}
          <div className="space-y-2.5 border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Link2 className="h-3.5 w-3.5" />
                <span>Lien de partage (sans compte)</span>
              </h4>
              <span className="text-[11px] text-slate-500">{placedCount} jeu(x) classé(s)</span>
            </div>

            {placedCount === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
                Place au moins un jeu dans un tier pour générer un lien de partage.
              </p>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition-colors cursor-pointer"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedUrl ? "Copié !" : "Copier"}</span>
                </button>
              </div>
            )}
            <p className="text-[11px] text-slate-500">
              Tout le classement est encodé directement dans l&apos;URL : tes amis peuvent voir ta tier list et même la
              cloner.
            </p>
          </div>

          {/* Bonus ZIP Export for TierMaker */}
          <div className="space-y-2 border-t border-slate-800 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Bonus — Export pour TierMaker (.zip)
            </h4>
            <button
              type="button"
              disabled={exportingZip || totalGamesCount === 0}
              onClick={onDownloadZip}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-slate-600 hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {exportingZip ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderArchive className="h-4 w-4 text-amber-300" />}
              <span>
                {exportingZip && zipProgress
                  ? `Téléchargement des jaquettes (${zipProgress.done}/${zipProgress.total})…`
                  : `Télécharger les ${totalGamesCount} jaquettes en .ZIP`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
