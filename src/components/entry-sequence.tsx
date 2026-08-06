"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { Sun, Wind, Zap, BatteryCharging, Gem, Cable } from "lucide-react";
import { Mark } from "@/components/brand";
import { useI18n } from "@/lib/i18n";

const orbitIcons = [Sun, BatteryCharging, Zap, Gem, Wind, Cable];

/**
 * Sequência de entrada temática do MOX.
 * phase="verifying": materiais orbitam e convergem para a marca (o "destino").
 * phase="success":  colapsa em um selo de acesso liberado.
 */
export function EntrySequence({
  phase,
}: {
  phase: "verifying" | "success";
}) {
  const { t } = useI18n();
  const radius = 96;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[300] grid place-items-center bg-bg/95 backdrop-blur-xl"
    >
      {/* glow de fundo */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgb(var(--accent) / 0.18), transparent 62%)",
          filter: "blur(30px)",
        }}
      />

      <div className="relative flex flex-col items-center">
        <div className="relative grid h-[260px] w-[260px] place-items-center">
          {/* anéis de radar */}
          <AnimatePresence>
            {phase === "verifying" &&
              [0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  aria-hidden
                  className="absolute rounded-full border border-lime/40"
                  style={{ width: 120, height: 120 }}
                  initial={{ scale: 0.5, opacity: 0.7 }}
                  animate={{ scale: 2.1, opacity: 0 }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    delay: i * 1,
                    ease: "easeOut",
                  }}
                />
              ))}
          </AnimatePresence>

          {/* órbita de materiais convergindo */}
          <AnimatePresence>
            {phase === "verifying" && (
              <motion.div
                className="absolute inset-0"
                initial={{ rotate: 0 }}
                animate={{ rotate: 360 }}
                transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
              >
                {orbitIcons.map((Icon, i) => {
                  const angle = (i / orbitIcons.length) * Math.PI * 2;
                  const x = Math.cos(angle) * radius;
                  const y = Math.sin(angle) * radius;
                  return (
                    <motion.span
                      key={i}
                      className="absolute left-1/2 top-1/2 grid h-9 w-9 place-items-center rounded-xl border border-line-2 bg-surface-2 text-lime-soft"
                      style={{ marginLeft: -18, marginTop: -18 }}
                      animate={{
                        x: [x, x * 0.15, x],
                        y: [y, y * 0.15, y],
                        opacity: [0.55, 1, 0.55],
                      }}
                      transition={{
                        duration: 2.4,
                        repeat: Infinity,
                        delay: i * 0.18,
                        ease: "easeInOut",
                      }}
                    >
                      <motion.span
                        animate={{ rotate: -360 }}
                        transition={{
                          duration: 9,
                          repeat: Infinity,
                          ease: "linear",
                        }}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </motion.span>
                    </motion.span>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          {/* núcleo: marca ou selo de sucesso */}
          <AnimatePresence mode="wait">
            {phase === "verifying" ? (
              <motion.div
                key="mark"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                className="relative grid h-20 w-20 place-items-center rounded-3xl border border-line-2 bg-surface-2 shadow-glow"
              >
                <motion.div
                  animate={{ scale: [1, 1.08, 1] }}
                  transition={{ duration: 1.6, repeat: Infinity }}
                >
                  <Mark className="h-9 w-9" />
                </motion.div>
              </motion.div>
            ) : (
              <motion.div
                key="check"
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                className="relative grid h-24 w-24 place-items-center rounded-full bg-lime shadow-glow"
              >
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.15, type: "spring", stiffness: 400 }}
                >
                  <Check className="h-11 w-11 text-lime-ink" strokeWidth={3} />
                </motion.span>
                {/* faísca de sucesso */}
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-full border-2 border-lime"
                  initial={{ scale: 1, opacity: 0.8 }}
                  animate={{ scale: 1.8, opacity: 0 }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* texto de status */}
        <div className="mt-4 h-16 text-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={phase}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
            >
              <p className="display text-xl text-text">
                {phase === "verifying"
                  ? t("login.verifying")
                  : t("login.success")}
              </p>
              <p className="mt-1 text-[0.85rem] text-dim">
                {phase === "verifying"
                  ? t("brand.tagline")
                  : t("login.entering")}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* barra de progresso */}
        <div className="mt-2 h-1 w-52 overflow-hidden rounded-full bg-surface-3">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-lime-soft to-lime"
            initial={{ width: "8%" }}
            animate={{ width: phase === "success" ? "100%" : "70%" }}
            transition={{ duration: phase === "success" ? 0.5 : 1.3, ease: "easeInOut" }}
          />
        </div>
      </div>
    </motion.div>
  );
}
