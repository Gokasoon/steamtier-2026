import { useState } from "react";
import { AlertCircle, ExternalLink, Gamepad2, HelpCircle, Loader2, Sparkles, UserSearch } from "lucide-react";

interface ConnectPanelProps {
  loading: boolean;
  error: string | null;
  warning: string | null;
  defaultYear: string;
  compact?: boolean;
  onFetchSteam: (input: string, year: string) => Promise<void>;
  onLoadDemo: () => void;
  onClose?: () => void;
}

export function ConnectPanel({
  loading,
  error,
  warning,
  defaultYear,
  compact = false,
  onFetchSteam,
  onLoadDemo,
  onClose,
}: ConnectPanelProps) {
  const [input, setInput] = useState("");
  const [year, setYear] = useState(defaultYear);
  const [showHelp, setShowHelp] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    await onFetchSteam(input.trim(), year);
  };

  return (
    <div
      className={`mx-auto w-full ${
        compact ? "max-w-2xl" : "max-w-3xl py-6 sm:py-10"
      }`}
    >
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/80 p-6 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-8">
        {/* Decorative top glow */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/60 to-transparent" />

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            Fermer ✕
          </button>
        )}

        <div className="mb-6 text-center">
          {!compact && (
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>Rétrospective &amp; Tier List 2026</span>
            </div>
          )}
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {compact ? "Importer un compte Steam" : "Classe tes jeux Steam de 2026"}
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
            Connecte ton profil Steam ou colle ton lien de profil pour importer automatiquement les jeux auxquels tu as
            joué cette année, puis exporte ta tier list en PNG ou partage-la avec tes amis.
          </p>
        </div>

        {/* Error / Warning banners */}
        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div className="leading-relaxed">{error}</div>
          </div>
        )}

        {warning && !error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="leading-relaxed">{warning}</div>
          </div>
        )}

        {/* Primary Steam OpenID button */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            href="/api/auth/steam"
            className="flex flex-1 items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#1b2838] to-[#2a475e] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/30 ring-1 ring-sky-400/30 transition-all hover:from-[#23354a] hover:to-[#355975] hover:ring-sky-400/60"
          >
            <svg className="h-5 w-5 fill-current text-sky-300" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z" />
            </svg>
            <span>Se connecter avec Steam</span>
          </a>

          <button
            type="button"
            onClick={onLoadDemo}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-5 py-3.5 text-sm font-semibold text-indigo-200 transition-colors hover:bg-indigo-500/25 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-indigo-300" />
            <span>Tester en mode démo</span>
          </button>
        </div>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">ou saisir un profil</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        {/* Manual profile input form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <UserSearch className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="URL de profil Steam, pseudo ou SteamID64…"
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-3 pr-3.5 pl-10 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-500"
            />
          </div>

          <select
            aria-label="Année des jeux"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-3 text-sm text-slate-200 outline-none focus:border-sky-500 cursor-pointer"
          >
            <option value="2026">Année 2026</option>
            <option value="2025">Année 2025</option>
            <option value="2024">Année 2024</option>
            <option value="all">Toute la bibliothèque</option>
          </select>

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? "Chargement…" : "Importer"}</span>
          </button>
        </form>

        {/* Privacy Help Toggle */}
        <div className="mt-5 border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={() => setShowHelp((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-sky-300 transition-colors cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Comment rendre mes jeux 2026 visibles par l&apos;app ?</span>
          </button>

          {showHelp && (
            <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs leading-relaxed text-slate-300">
              <p>
                Pour que Steam autorise l&apos;import de tes jeux de 2026, il faut que l&apos;une de ces deux options
                soit activée :
              </p>
              <ul className="list-disc space-y-1 pl-4 text-slate-400">
                <li>
                  <strong className="text-slate-200">Recommandé (le plus précis)</strong> : rends ta{" "}
                  <a
                    href="https://store.steampowered.com/replay"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-sky-400 hover:underline"
                  >
                    Rétrospective Steam 2026 <ExternalLink className="h-3 w-3" />
                  </a>{" "}
                  publique (bouton Partager → Public). L&apos;app récupère alors exactement tes jeux et % de temps de
                  2026.
                </li>
                <li>
                  <strong className="text-slate-200">Alternative</strong> : dans tes{" "}
                  <a
                    href="https://steamcommunity.com/my/edit/settings"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-sky-400 hover:underline"
                  >
                    paramètres de confidentialité Steam <ExternalLink className="h-3 w-3" />
                  </a>
                  , passe <em>Détails des jeux</em> sur <strong>Public</strong> et décoche{" "}
                  <em>« Toujours garder mon temps de jeu total privé »</em>.
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
