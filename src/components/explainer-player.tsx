"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";

export type ExplainerScenario = {
  title: string;
  token?: string;
  moments: {
    at: number;
    badge?: string;
    tone?: "ok" | "bad" | "wait";
    cut?: number;
    states: string[];
    caption: ReactNode;
  }[];
  extra: ReactNode;
};

const MOMENT_MS = 3200;

/** Plays the scenarios of an `Explainer`. Starts once when scrolled into view. */
export function ExplainerPlayer({
  title,
  actors,
  scenarios,
}: {
  title: string;
  actors: { id: string; title: string; icon: ReactNode }[];
  scenarios: ExplainerScenario[];
}) {
  const { t } = useI18n();
  const baseId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const touched = useRef(false);
  const [active, setActive] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const scenario = scenarios[active];
  const last = scenario.moments.length - 1;
  const now = scenario.moments[step];
  const running = playing && step < last;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        if (!touched.current) setPlaying(true);
      },
      { threshold: 0.6 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setStep((s) => s + 1), MOMENT_MS);
    return () => window.clearTimeout(timer);
  }, [running, step, active]);

  function choose(index: number) {
    touched.current = true;
    setActive(index);
    setStep(0);
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function goTo(index: number) {
    touched.current = true;
    setPlaying(false);
    setStep(index);
  }

  function toggle() {
    touched.current = true;
    if (step === last) setStep(0);
    setPlaying(!running);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const end = scenarios.length - 1;
    let next = active;
    if (event.key === "ArrowRight") next = active === end ? 0 : active + 1;
    else if (event.key === "ArrowLeft") next = active === 0 ? end : active - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = end;
    else return;
    event.preventDefault();
    choose(next);
    tabRefs.current[next]?.focus();
  }

  const ended = step === last;
  const label = running
    ? t("explainer.pause")
    : ended
      ? t("explainer.replay")
      : t("explainer.play");
  const ButtonIcon = running ? Pause : ended ? RotateCcw : Play;

  return (
    <figure
      ref={rootRef}
      className="ex not-prose"
      aria-label={title}
      style={{ "--ex-n": actors.length, "--ex-at": now.at } as CSSProperties}
    >
      <figcaption className="ex-title">{title}</figcaption>
      <div className="ex-bar">
        <div role="tablist" aria-label={title} className="doc-tablist" onKeyDown={onKeyDown}>
          {scenarios.map((s, i) => (
            <button
              key={s.title}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${i}`}
              aria-selected={active === i}
              aria-controls={`${baseId}-panel-${i}`}
              tabIndex={active === i ? 0 : -1}
              onClick={() => choose(i)}
              className="doc-tab"
            >
              {s.title}
            </button>
          ))}
        </div>
        <button type="button" className="ex-play" onClick={toggle}>
          <ButtonIcon aria-hidden />
          {label}
        </button>
      </div>

      <div className="ex-scene" data-tone={now.tone} aria-hidden>
        <div className="ex-lines">
          {actors.slice(1).map((a, i) => (
            <span
              key={a.id}
              className="ex-line"
              data-cut={now.cut === i + 1 || undefined}
              data-done={now.at > i || undefined}
            />
          ))}
        </div>
        {scenario.token ? (
          <div key={active} className="ex-token">
            <span>{scenario.token}</span>
          </div>
        ) : null}
        <div className="ex-actors">
          {actors.map((a, i) => (
            <div key={a.id} className="ex-actor" data-here={now.at === i || undefined}>
              <span className="ex-dot">{a.icon}</span>
              <span className="ex-name">{a.title}</span>
              <span key={now.states[i]} className="ex-state">
                {now.states[i]}
              </span>
            </div>
          ))}
        </div>
      </div>

      {scenarios.map((s, i) => (
        <div
          key={s.title}
          role="tabpanel"
          id={`${baseId}-panel-${i}`}
          aria-labelledby={`${baseId}-tab-${i}`}
          hidden={active !== i}
          className="ex-panel"
        >
          <div className="ex-steps">
            {s.moments.map((m, k) => (
              <button
                key={k}
                type="button"
                className="ex-step"
                aria-label={t("explainer.step", { n: String(k + 1), total: String(s.moments.length) })}
                aria-current={active === i && step === k ? "step" : undefined}
                data-done={k < step || undefined}
                data-tone={k <= step ? m.tone : undefined}
                onClick={() => goTo(k)}
              />
            ))}
          </div>
          <ol className="ex-captions" role="list" aria-live={running ? "off" : "polite"}>
            {s.moments.map((m, k) => (
              <li key={k} data-on={step === k || undefined}>
                {m.badge ? (
                  <span className="ex-badge" data-tone={m.tone}>
                    {m.badge}
                  </span>
                ) : null}{" "}
                {m.caption}
              </li>
            ))}
          </ol>
          {s.extra ? <div className="ex-extra">{s.extra}</div> : null}
        </div>
      ))}
    </figure>
  );
}
