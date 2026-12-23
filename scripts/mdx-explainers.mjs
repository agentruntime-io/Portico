import { visit } from "unist-util-visit";

const attr = (node, name) => {
  const value = (node.attributes ?? []).find((a) => a.name === name)?.value;
  return typeof value === "string" ? value : undefined;
};

function descendants(node, name) {
  const found = [];
  visit(node, (n) => {
    if (n.name === name) found.push(n);
  });
  return found;
}

/** Mistakes in `<Explainer>` blocks that would otherwise draw the wrong picture silently. */
export function findExplainerProblems(tree) {
  const problems = [];
  visit(tree, (node) => {
    if (node.name !== "Explainer") return;
    const add = (n, message) => problems.push({ line: n.position?.start.line ?? 1, message });
    const ids = new Set(descendants(node, "Actor").map((a) => attr(a, "id")));
    const scenarios = descendants(node, "Scenario");
    if (!ids.size || !scenarios.length) add(node, "<Explainer> needs at least one <Actor> and one <Scenario>");
    for (const scenario of scenarios) {
      const moments = descendants(scenario, "Moment");
      if (!moments.length) add(scenario, "<Scenario> has no <Moment>");
      for (const moment of moments) {
        const states = (attr(moment, "states") ?? "").split(";").filter((s) => s.trim());
        const named = [attr(moment, "at"), attr(moment, "cut"), ...states.map((s) => s.split(":")[0].trim())];
        if (named[0] === undefined) add(moment, '<Moment> needs at="actor id"');
        for (const id of named) {
          if (id !== undefined && !ids.has(id)) add(moment, `<Moment> names an unknown actor "${id}"`);
        }
      }
    }
  });
  return problems;
}
