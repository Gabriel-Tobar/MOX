"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Renderiza o conteúdo direto no <body>, fora da árvore de quem chamou.
 *
 * Motivo concreto: a topbar é `sticky` com `backdrop-blur`, e um ancestral com
 * `backdrop-filter` cria um containing block novo — dentro dele, `position: fixed`
 * passa a se medir pela topbar em vez da viewport. Era por isso que a ficha aberta
 * pela busca aparecia como uma caixinha presa no topo, em vez de cobrir a tela.
 *
 * O portal tira o modal de baixo desse efeito sem mexer no layout da topbar.
 */
export function ModalPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  // O portal só existe no cliente: no SSR não há document pra receber o nó.
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;
  return createPortal(children, document.body);
}
