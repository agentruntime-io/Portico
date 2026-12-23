import { Children, Fragment, isValidElement, type FC, type ReactNode } from "react";
import {
  ExplainerPlayer,
  type ExplainerScenario,
} from "@/components/explainer-player";
import { Icon, unwrapSingleParagraph } from "@/components/mdx-cards";

// Visual explainer: a short story told on one picture. Authors write Actor, Scenario and
// Moment elements; this server component turns them into plain data for the client player.

export type ExplainerTone = "ok" | "bad" | "wait";

type ActorProps = { id: string; title: string; icon?: string };
type MomentProps = {
  /** Id of the actor the token is at. */
  at: string;
  /** Short result shown before the caption. */
  badge?: string;
  tone?: ExplainerTone;
  /** What actors show from this moment on: `device: offline; cloud: waiting`. */
  states?: string;
  /** Actor the token cannot reach: the line before it is drawn broken. */
  cut?: string;
  children?: ReactNode;
};
type ScenarioProps = { title: string; token?: string; children?: ReactNode };

/** One place in the picture. Read by `Explainer`; renders nothing by itself. */
export const Actor: FC<ActorProps> = () => null;

/** One moment of a scenario; children are the caption. Read by `Explainer`. */
export const Moment: FC<MomentProps> = () => null;

/** One version of the story: `Moment`s, then optional MDX (such as code) shown under them. */
export const Scenario: FC<ScenarioProps> = () => null;

/** Children as a flat list, without the whitespace and fragments MDX may add. */
function flatten(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flatten(child.props.children)
      : [child],
  );
}

function parseStates(value?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (value ?? "").split(";")) {
    const at = part.indexOf(":");
    if (at > 0) out[part.slice(0, at).trim()] = part.slice(at + 1).trim();
  }
  return out;
}

export function Explainer({ title, children }: { title: string; children?: ReactNode }) {
  const all = flatten(children);
  const actors = all.flatMap((c) =>
    isValidElement<ActorProps>(c) && c.type === Actor ? [c.props] : [],
  );
  const index = new Map(actors.map((a, i) => [a.id, i]));

  const scenarios: ExplainerScenario[] = all.flatMap((c) => {
    if (!isValidElement<ScenarioProps>(c) || c.type !== Scenario) return [];
    const parts = flatten(c.props.children);
    let position = 0;
    let states: Record<string, string> = {};
    const moments = parts.flatMap((p) => {
      if (!isValidElement<MomentProps>(p) || p.type !== Moment) return [];
      const { at, badge, tone, cut, children: caption } = p.props;
      position = index.get(at) ?? position;
      states = { ...states, ...parseStates(p.props.states) };
      return [
        {
          at: position,
          badge,
          tone,
          cut: cut ? index.get(cut) : undefined,
          states: actors.map((a) => states[a.id] ?? ""),
          caption: unwrapSingleParagraph(caption),
        },
      ];
    });
    const rest = parts.filter((p) => !(isValidElement(p) && p.type === Moment));
    const extra = rest.some((p) => typeof p !== "string" || p.trim()) ? rest : null;
    return moments.length
      ? [{ title: c.props.title, token: c.props.token, moments, extra }]
      : [];
  });

  if (!actors.length || !scenarios.length) return null;
  return (
    <ExplainerPlayer
      title={title}
      actors={actors.map((a) => ({
        id: a.id,
        title: a.title,
        icon: <Icon icon={a.icon ?? "layers"} className="ex-icon" />,
      }))}
      scenarios={scenarios}
    />
  );
}
