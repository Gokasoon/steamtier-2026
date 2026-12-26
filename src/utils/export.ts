import { toBlob, toPng } from "html-to-image";
import JSZip from "jszip";
import type { CardFormat, SteamGame } from "../types";
import { getGameImageUrl } from "./storage";

function sanitizeFilename(input: string): string {
  return (
    input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
      .slice(0, 60) || "steam-tierlist-2026"
  );
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    images.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    })
  );
}

export async function downloadTierListPng(element: HTMLElement, title: string): Promise<void> {
  await waitForImages(element);
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: "#0b101b",
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.exportIgnore === "true") {
        return false;
      }
      return true;
    },
  });

  const link = document.createElement("a");
  link.download = `${sanitizeFilename(title)}.png`;
  link.href = dataUrl;
  link.click();
}

export async function copyTierListPngToClipboard(element: HTMLElement): Promise<boolean> {
  if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
    return false;
  }
  await waitForImages(element);
  const blob = await toBlob(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: "#0b101b",
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.exportIgnore === "true") {
        return false;
      }
      return true;
    },
  });
  if (!blob) return false;
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  return true;
}

export async function downloadCoversZip(
  games: SteamGame[],
  format: CardFormat,
  title: string,
  onProgress?: (done: number, total: number) => void
): Promise<number> {
  const zip = new JSZip();
  let added = 0;
  const total = games.length;

  const concurrency = 6;
  let index = 0;

  async function worker() {
    while (index < games.length) {
      const currentIdx = index++;
      const game = games[currentIdx];
      const url = getGameImageUrl(game.appid, format, game.customImage, game.libraryAsset, game.headerAsset);
      if (url) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const blob = await res.blob();
            const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
            const prefix = String(currentIdx + 1).padStart(2, "0");
            zip.file(`${prefix}-${sanitizeFilename(game.name)}.${ext}`, blob);
            added++;
          }
        } catch {
          // Skip failed image
        }
      }
      onProgress?.(Math.min(index, total), total);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, total || 1) }, () => worker()));

  if (added === 0) return 0;

  const content = await zip.generateAsync({ type: "blob" });
  const blobUrl = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = `${sanitizeFilename(title)}-jaquettes.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  return added;
}
