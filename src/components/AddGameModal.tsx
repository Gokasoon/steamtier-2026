import { useEffect, useState } from "react";
import { ImagePlus, Loader2, Plus, Search, X } from "lucide-react";
import type { SteamGame, SteamSearchResult } from "../types";

interface AddGameModalProps {
  existingAppIds: Set<number>;
  onAddGame: (game: SteamGame) => void;
  onClose: () => void;
}

export function AddGameModal({ existingAppIds, onAddGame, onClose }: AddGameModalProps) {
  const [tab, setTab] = useState<"steam" | "custom">("steam");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SteamSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  // Custom game form
  const [customName, setCustomName] = useState("");
  const [customHours, setCustomHours] = useState("");
  const [customImage, setCustomImage] = useState("");

  useEffect(() => {
    if (tab !== "steam") return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/steam/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = (await res.json()) as { results?: SteamSearchResult[] };
          setResults(data.results ?? []);
        }
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query, tab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCustomImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const hours = Number.parseFloat(customHours.replace(",", "."));
    const game: SteamGame = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: customName.trim(),
      playtimeForever: Number.isFinite(hours) && hours > 0 ? Math.round(hours * 60) : 0,
      customImage: customImage.trim() || undefined,
      source: "manual",
    };
    onAddGame(game);
    setCustomName("");
    setCustomHours("");
    setCustomImage("");
    onClose();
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
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 className="font-display text-lg font-bold text-white">Ajouter un jeu</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800 px-5 pt-2">
          <button
            type="button"
            onClick={() => setTab("steam")}
            className={`border-b-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "steam"
                ? "border-sky-400 text-sky-300"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Catalogue Steam
          </button>
          <button
            type="button"
            onClick={() => setTab("custom")}
            className={`border-b-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "custom"
                ? "border-sky-400 text-sky-300"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Jeu personnalisé (hors Steam)
          </button>
        </div>

        <div className="p-5">
          {tab === "steam" ? (
            <div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un jeu Steam (ex: Silksong, Clair Obscur, GTA…)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-9 pl-9 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-500"
                />
                {searching && (
                  <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-sky-400" />
                )}
              </div>

              <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {results.length === 0 && query.trim().length >= 2 && !searching && (
                  <p className="py-6 text-center text-xs text-slate-500">Aucun résultat trouvé sur Steam.</p>
                )}
                {query.trim().length < 2 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Tape au moins 2 lettres pour chercher un jeu sur le magasin Steam.
                  </p>
                )}

                {results.map((item) => {
                  const alreadyAdded = existingAppIds.has(item.appid);
                  return (
                    <div
                      key={item.appid}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-2"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={`/api/steam/image?appid=${item.appid}&type=header`}
                          alt={item.name}
                          className="h-10 w-20 shrink-0 rounded object-cover bg-slate-800"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-100">{item.name}</p>
                          <p className="text-[11px] text-slate-500">AppID {item.appid}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => {
                          onAddGame({
                            id: `steam-${item.appid}`,
                            appid: item.appid,
                            name: item.name,
                            playtimeForever: 0,
                            source: "manual",
                          });
                        }}
                        className={`flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          alreadyAdded
                            ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                            : "bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer"
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{alreadyAdded ? "Déjà ajouté" : "Ajouter"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <form onSubmit={handleAddCustom} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Nom du jeu *</label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="ex: Mario Kart World, Zelda, Jeu Game Pass…"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Temps de jeu estimé en heures (optionnel)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={customHours}
                  onChange={(e) => setCustomHours(e.target.value)}
                  placeholder="ex: 25"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Jaquette locale (optionnel)</label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-4 text-xs text-slate-300 hover:border-sky-500/60 hover:text-sky-300 transition-colors">
                  <ImagePlus className="h-4 w-4" />
                  <span>{customImage ? "Image chargée ✓ (cliquer pour changer)" : "Choisir une image (.jpg, .png, .webp)"}</span>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
              >
                Ajouter à ma liste
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
