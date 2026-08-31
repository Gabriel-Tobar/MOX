"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link2,
  Quote,
  Strikethrough,
  ImagePlus,
  Video,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReviewBlock } from "@/lib/types";

/** Limite de arquivo aceito no modo demo — a mídia vira base64 dentro do localStorage. */
const MAX_IMAGE_MB = 4;
const MAX_VIDEO_MB = 12;

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function uid() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

/**
 * Editor de texto formatado + mídia usado nas avaliações.
 *
 * O texto vive num `contentEditable` (negrito, itálico, sublinhado, riscado, listas,
 * citação e link, via `document.execCommand` — legado, mas é o que funciona em todos os
 * navegadores sem trazer um editor inteiro de dependência). Imagem e vídeo NÃO entram no
 * meio do HTML: viram blocos próprios abaixo do texto, o que mantém o HTML limpo o
 * bastante pra ser sanitizado com segurança na hora de exibir.
 */
export function RichEditor({
  html,
  blocks,
  onChangeHtml,
  onChangeBlocks,
  placeholder,
  minHeight = 120,
}: {
  html: string;
  blocks: ReviewBlock[];
  onChangeHtml: (html: string) => void;
  onChangeBlocks: (blocks: ReviewBlock[]) => void;
  placeholder?: string;
  minHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  /** Seleção guardada antes de abrir o campo de link — o foco no input a perderia. */
  const savedRange = useRef<Range | null>(null);

  // Só escreve no DOM quando o valor externo diverge do que está digitado: escrever
  // sempre jogaria o cursor pro começo a cada tecla.
  useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== html) el.innerHTML = html;
  }, [html]);

  const sync = useCallback(() => {
    if (ref.current) onChangeHtml(ref.current.innerHTML);
  }, [onChangeHtml]);

  function exec(command: string, value?: string) {
    ref.current?.focus();
    document.execCommand(command, false, value);
    sync();
  }

  function openLink() {
    const sel = window.getSelection();
    savedRange.current = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
    setLinkUrl("");
    setLinkOpen(true);
  }

  function applyLink() {
    const url = linkUrl.trim();
    setLinkOpen(false);
    if (!url) return;
    const safe = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    ref.current?.focus();
    // Devolve a seleção que existia antes de o campo de link roubar o foco.
    const sel = window.getSelection();
    if (savedRange.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
    document.execCommand("createLink", false, safe);
    sync();
  }

  async function addMedia(file: File | undefined, kind: "image" | "video") {
    if (!file) return;
    const maxMb = kind === "image" ? MAX_IMAGE_MB : MAX_VIDEO_MB;
    if (file.size > maxMb * 1024 * 1024) {
      setError(`Arquivo muito grande. Limite de ${maxMb}MB para ${kind === "image" ? "imagem" : "vídeo"}.`);
      return;
    }
    setError(null);
    const url = await fileToDataUrl(file);
    onChangeBlocks([...blocks, { id: uid(), type: kind, url }]);
  }

  // Colar de outro site traz HTML com estilos e scripts junto — só o texto entra.
  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
    sync();
  }

  const isEmpty = !html || html === "<br>" || html === "<div><br></div>";

  return (
    <div className="rounded-xl border border-line-2 bg-surface-2 focus-within:border-lime/40">
      {/* barra de ferramentas */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line-2 px-2 py-1.5">
        <ToolButton onClick={() => exec("bold")} title="Negrito"><Bold className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton onClick={() => exec("italic")} title="Itálico"><Italic className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton onClick={() => exec("underline")} title="Sublinhado"><Underline className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton onClick={() => exec("strikeThrough")} title="Riscado"><Strikethrough className="h-3.5 w-3.5" /></ToolButton>
        <span className="mx-1 h-4 w-px bg-line-2" />
        <ToolButton onClick={() => exec("insertUnorderedList")} title="Lista"><List className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton onClick={() => exec("insertOrderedList")} title="Lista numerada"><ListOrdered className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton onClick={() => exec("formatBlock", "<blockquote>")} title="Citação"><Quote className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton onClick={openLink} title="Link"><Link2 className="h-3.5 w-3.5" /></ToolButton>
        <span className="mx-1 h-4 w-px bg-line-2" />
        <label className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-dim transition-colors hover:bg-surface-3 hover:text-lime-soft" title="Imagem">
          <ImagePlus className="h-3.5 w-3.5" />
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { void addMedia(e.target.files?.[0], "image"); e.target.value = ""; }} />
        </label>
        <label className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-dim transition-colors hover:bg-surface-3 hover:text-lime-soft" title="Vídeo">
          <Video className="h-3.5 w-3.5" />
          <input type="file" accept="video/*" className="hidden" onChange={(e) => { void addMedia(e.target.files?.[0], "video"); e.target.value = ""; }} />
        </label>
      </div>

      {linkOpen && (
        <div className="flex items-center gap-1.5 border-b border-line-2 px-2 py-1.5">
          <input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyLink(); } }}
            placeholder="https://..."
            autoFocus
            className="flex-1 rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-[0.8rem] text-text outline-none placeholder:text-dim focus:border-lime/40"
          />
          <button type="button" onClick={applyLink} className="rounded-lg bg-lime px-2.5 py-1.5 text-[0.76rem] font-medium text-lime-ink">Aplicar</button>
          <button type="button" onClick={() => setLinkOpen(false)} className="grid h-7 w-7 place-items-center rounded-lg text-dim hover:text-text"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {/* área de texto */}
      <div className="relative">
        {isEmpty && placeholder && (
          <span className="pointer-events-none absolute left-3.5 top-3 text-[0.85rem] text-dim">{placeholder}</span>
        )}
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          onInput={sync}
          onBlur={sync}
          onPaste={handlePaste}
          role="textbox"
          aria-multiline="true"
          aria-label={placeholder}
          style={{ minHeight }}
          className="rich-body px-3.5 py-3 text-[0.85rem] leading-relaxed text-text outline-none"
        />
      </div>

      {/* mídia anexada */}
      {blocks.length > 0 && (
        <div className="grid grid-cols-2 gap-2 border-t border-line-2 p-2 sm:grid-cols-3">
          {blocks.map((b) => (
            <div key={b.id} className="group relative overflow-hidden rounded-lg border border-line-2 bg-surface">
              {b.type === "image" ? (
                <img src={b.url} alt="" className="h-24 w-full object-cover" />
              ) : b.type === "video" ? (
                <video src={b.url} className="h-24 w-full object-cover" muted playsInline />
              ) : null}
              <button
                type="button"
                onClick={() => onChangeBlocks(blocks.filter((x) => x.id !== b.id))}
                className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-md bg-black/60 text-white/85 opacity-0 transition-opacity hover:text-rose-300 group-hover:opacity-100"
                title="Remover"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <p className="border-t border-line-2 px-3 py-2 text-[0.76rem] text-rose-300">{error}</p>}
    </div>
  );
}

function ToolButton({ onClick, title, children }: { onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      // `onMouseDown` em vez de `onClick`: o clique tiraria o foco do editor antes do
      // comando rodar, e o `execCommand` perderia a seleção que ia formatar.
      onMouseDown={(e) => { e.preventDefault(); onClick(); }}
      title={title}
      className={cn("grid h-7 w-7 place-items-center rounded-lg text-dim transition-colors hover:bg-surface-3 hover:text-lime-soft")}
    >
      {children}
    </button>
  );
}
