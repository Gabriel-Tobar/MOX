import Link from "next/link";
import { Mark } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-center">
      <div className="glow-page" aria-hidden />
      <div className="relative">
        <Mark className="mx-auto h-12 w-12" />
        <h1 className="display mt-6 text-6xl text-text">404</h1>
        <p className="mt-3 max-w-[40ch] text-muted">
          Este ativo não está no mapa. A página que você procura não existe ou foi movida.
        </p>
        <Link
          href="/dashboard"
          className="mt-7 inline-flex items-center justify-center rounded-pill bg-lime px-5 py-2.5 text-[0.92rem] font-semibold text-lime-ink transition-transform hover:-translate-y-0.5"
        >
          Voltar ao sistema
        </Link>
      </div>
    </main>
  );
}
