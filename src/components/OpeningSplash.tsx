import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import logo from "@/assets/logo.jpeg";

const INTRO_SESSION_KEY = "studyspark_opening_splash_shown";

const OpeningSplash = () => {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== "1";
  });

  useEffect(() => {
    if (!visible) return;
    window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1750);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="studyspark-opening-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -18, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-navy-dark text-white select-none cursor-pointer"
          aria-label="StudySpark intro animation"
        >
          {/* Ambient radial glows */}
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1.15, opacity: 0.35 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[hsl(var(--brand-blue))] blur-3xl"
          />
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1.2, opacity: 0.35 }}
            transition={{ duration: 1.2, delay: 0.1, ease: "easeOut" }}
            className="pointer-events-none absolute -bottom-24 -right-24 h-[28rem] w-[28rem] rounded-full bg-[hsl(var(--brand-violet))] blur-3xl"
          />

          <div className="relative flex flex-col items-center px-6 text-center">
            {/* Glowing logo emblem */}
            <motion.div
              initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
              className="relative mb-6"
            >
              <div className="absolute -inset-2 rounded-3xl gradient-spark opacity-60 blur-lg animate-pulse" />
              <div className="relative h-20 w-20 sm:h-24 sm:w-24 rounded-2xl border border-white/20 bg-navy p-1.5 shadow-2xl overflow-hidden">
                <img
                  src={logo}
                  alt="StudySpark"
                  className="h-full w-full rounded-xl object-cover"
                />
              </div>
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.35, duration: 0.35 }}
                className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full gradient-spark shadow-lg"
              >
                <Sparkles className="h-3.5 w-3.5 text-white" />
              </motion.div>
            </motion.div>

            {/* Brand wordmark */}
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.5, ease: "easeOut" }}
              className="font-heading text-4xl sm:text-5xl font-bold tracking-tight"
            >
              Study<span className="text-gradient">Spark</span>
            </motion.h1>

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 0.85, y: 0 }}
              transition={{ delay: 0.45, duration: 0.45, ease: "easeOut" }}
              className="mt-2.5 max-w-sm text-xs sm:text-sm text-slate-200"
            >
              Curated Study Notes, Important Questions &amp; Student Community
            </motion.p>

            {/* Animated progress bar */}
            <div className="mt-7 h-1.5 w-48 overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 1.45, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full gradient-spark"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OpeningSplash;
