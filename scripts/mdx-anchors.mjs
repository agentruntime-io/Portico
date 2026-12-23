import GithubSlugger from "github-slugger";
import { visit } from "unist-util-visit";

const CUSTOM_ID_COMMENT = /^\/\*#([A-Za-z][\w-]*)\*\/$/;

/** Visible text of a heading, as rehype-slug reads it (images and expressions add nothing). */
function headingText(node) {
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  return (node.children ?? []).map(headingText).join("");
}

/** Same rule as `Section` in src/components/mdx-home.tsx, which derives an id from its title. */
function sectionId(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * The ids a page can be linked to: headings (custom `{#id}` or the rehype-slug id), `id="…"`
 * attributes, and `Section` titles. `tree` is the page parsed after `transformHeadingIds`.
 */
export function collectPageAnchors(tree) {
  const slugger = new GithubSlugger();
  const anchors = new Set();
  visit(tree, (node) => {
    if (node.type === "heading") {
      const custom = node.children
        .map((c) => (c.type === "mdxTextExpression" ? CUSTOM_ID_COMMENT.exec(c.value.trim()) : null))
        .find(Boolean);
      anchors.add(custom ? custom[1] : slugger.slug(headingText(node)));
      return;
    }
    if (node.type !== "mdxJsxFlowElement" && node.type !== "mdxJsxTextElement") return;
    const attr = (name) => {
      const found = (node.attributes ?? []).find((a) => a.name === name);
      return typeof found?.value === "string" ? found.value : undefined;
    };
    const id = attr("id") ?? (node.name === "Section" ? sectionId(attr("title") ?? "") : "");
    if (id) anchors.add(id);
  });
  return anchors;
}

/** The decoded `#fragment` of a link, or null when there is none. */
export function linkFragment(href) {
  const at = href.indexOf("#");
  if (at < 0 || at === href.length - 1) return null;
  const raw = href.slice(at + 1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
