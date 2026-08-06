import { Mark } from "@/components/brand";

/**
 * Loading da própria plataforma — usado pelo Next.js automaticamente
 * enquanto uma rota está sendo preparada. Sem spinner genérico.
 */
export default function Loading() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3">
        <Mark className="h-8 w-8 animate-pulse" />
        <span className="h-1 w-24 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full w-1/2 animate-[shimmer_1.1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-lime-soft to-lime" />
        </span>
      </div>
    </div>
  );
}
