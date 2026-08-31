/**
 * Sanitização do HTML das avaliações.
 *
 * O corpo da avaliação é escrito num campo `contentEditable`, ou seja: HTML produzido
 * no navegador de quem escreve, que depois aparece na tela de todo mundo que abre o
 * perfil. Nada disso pode chegar cru no `dangerouslySetInnerHTML` — um `<script>`,
 * um `onerror=` ou um `href="javascript:"` colado ali rodaria no navegador de quem lê.
 *
 * Por isso a limpeza é por lista de permissão: só as tags de formatação abaixo passam,
 * só os atributos abaixo passam, e `href` só sobrevive se for http(s) ou mailto.
 */

/** Tags de formatação aceitas no corpo de uma avaliação. */
const ALLOWED_TAGS = new Set([
  "B", "STRONG", "I", "EM", "U", "S", "STRIKE", "BR", "P", "DIV", "SPAN",
  "UL", "OL", "LI", "A", "BLOCKQUOTE", "CODE", "H3", "H4",
]);

/** Atributos aceitos, por tag. O resto (incluindo todo `on*`) é removido. */
const ALLOWED_ATTRS: Record<string, Set<string>> = {
  A: new Set(["href", "title"]),
};

/** Protocolos aceitos num link — barra `javascript:` e `data:` (vetor de XSS). */
function safeHref(value: string) {
  const v = value.trim();
  return /^(https?:|mailto:)/i.test(v) ? v : null;
}

/**
 * Limpa o HTML de uma avaliação, mantendo só formatação segura.
 * Roda no navegador (usa o parser do DOM); no servidor devolve o texto sem marcação,
 * que é o comportamento seguro pra um render inicial.
 */
export function sanitizeRichText(html: string): string {
  if (typeof document === "undefined") return stripTags(html);

  const root = document.createElement("div");
  root.innerHTML = html;

  function walk(node: Element) {
    // Copia a lista: remover nós durante a iteração bagunça o percurso.
    for (const child of Array.from(node.children)) {
      if (!ALLOWED_TAGS.has(child.tagName)) {
        // Tag barrada não leva o texto junto: o conteúdo sobe pro lugar dela.
        const text = document.createTextNode(child.textContent ?? "");
        child.replaceWith(text);
        continue;
      }
      const allowed = ALLOWED_ATTRS[child.tagName] ?? new Set<string>();
      for (const attr of Array.from(child.attributes)) {
        if (!allowed.has(attr.name.toLowerCase())) {
          child.removeAttribute(attr.name);
          continue;
        }
        if (attr.name.toLowerCase() === "href") {
          const href = safeHref(attr.value);
          if (href) child.setAttribute("href", href);
          else child.removeAttribute("href");
        }
      }
      if (child.tagName === "A") {
        // Link de terceiro sempre abre fora e sem acesso à janela de origem.
        child.setAttribute("target", "_blank");
        child.setAttribute("rel", "noopener noreferrer nofollow");
      }
      walk(child);
    }
  }

  walk(root);
  return root.innerHTML;
}

/** Remove toda a marcação — usado como fallback e pra gerar prévias em texto puro. */
export function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
}

/** Prévia curta em texto puro (lista de avaliações, notificações). */
export function richTextPreview(html: string, max = 140): string {
  const text = stripTags(html);
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** Uma avaliação só vale se tiver texto de verdade ou alguma mídia anexada. */
export function hasContent(html: string): boolean {
  return stripTags(html).length > 0;
}
