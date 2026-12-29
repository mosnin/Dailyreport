// Adapter for one pinned, owner-supplied release of the React Bits Pro site.
// The theme is built separately. Its source and distribution stay out of Git.
// Keep the original components, layout, effects, transitions and controls.
// Adapt copy, journal geometry, and the theme's system motion preference.
import mark from "../../lib/reports-mark.json" with { type: "json" };
import { parse } from "acorn";
import { journal } from "./journal.mjs";
import * as content from "./content.mjs";

const stringify = JSON.stringify;
const data = {
  DD: content.hero,
  ND: content.lead,
  x1: content.story,
  q6: content.steps,
  Yk: content.groups,
  H6: content.examples,
  kk: content.filters,
  jD: content.checks,
  k6: content.modes.map((m, i) => ({
    ...m,
    weeklyHref: ["/reports/weekly", "/trackers", "/reports/education"][i],
    weeklyCTA: ["Review the week", "Compare trackers", "Review study log"][i],
  })),
  $D: content.faq,
  HG: 0,
  gD: 0,
  GG: 0.57,
  qG: 0.72,
  WG: 1.92,
  r1: { x: -0.19, y: 0.18, z: -0.055 },
};
const copy = new Map([
  ["poggle", "reports"],
  ["Poggle home", "Reports home"],
  ["poggle-marketing-theme", "reports-site-theme"],
  ["© 2026 Poggle. All rights reserved.", "© 2026 Reports."],
  [
    "Project history and verification for people who work with coding agents.",
    "A daily record of your work, your goals and what you learn.",
  ],
  ["Documentation", "MCP guide"],
  ["Docs", "Connect MCP"],
  ["/docs", "/connect"],
  ["/sign_in", "/sign-in"],
  ["Pricing", "Workspace"],
  ["/#pricing", "/#workspace"],
  ["pricing", "workspace"],
  ["pricing-title", "workspace-title"],
  ["Can this release ship?", "Can you give directions in French?"],
  ["Orders export ", "French practice "],
  ["/ Revision 18", "/ Friday"],
  ["Handoff view", "Study example"],
  ["Review", "Practice"],
  ["Agent brief", "Next steps"],
  ["Handoff brief · Revision 18", "This week · French"],
  ["Verify the orders export", "A new route to the station"],
  ["View date evidence", "See the question"],
  ["Test passes", "I did it alone"],
  ["Test fails", "I needed help"],
  ["Run the date test on revision 18.", "Give directions without a hint."],
  [
    "Fix the swapped day and month, then rerun the date test.",
    "Review left and right. Then try another route.",
  ],
  [
    "All three checks passed. Send revision 18 for release review.",
    "Try a different route next week.",
  ],
  [
    "The last passing date check belongs to that earlier build.",
    "Give directions from the market to the station.",
  ],
  [
    "The current build swaps June 5 and May 6.",
    "Work on left and right before trying a new route.",
  ],
  [
    "June 5 now exports correctly as 2026/06/05.",
    "You described a new route without help. Revisit it next week.",
  ],
  [
    "Revision 18 exported June 5 as 2026/06/05. It matches the expected date.",
    "You gave all three turns in order, including the right turn at the bridge.",
  ],
  [
    "Revision 18 exported June 5 as 2026/05/06. The month and day are reversed.",
    "You needed a hint at the bridge. Practice the difference between gauche and droite.",
  ],
  ["What carries over", "Start with today."],
  ["between agents", "Look back on a week."],
  ["Which changes", "Which days"],
  ["need a review?", "do you want to revisit?"],
  ["Review changes over", "Review entries over"],
  [" lines", " words"],
  ["within policy", "other entries"],
  ["flagged for review", "to revisit"],
  ["Review any edit", "Review every entry"],
  ["Change tools.", "Connect an assistant."],
  ["Keep the context.", "Choose what it can do."],
  ["Read the integration guide", "Connect with MCP"],
  ["Reading a verification result", "What should you practice next?"],
  ["Example verdict", "Practice result"],
  ["Plans for your workspace", "Where do you want to start?"],
  ["Price comparison", "Choose a time frame"],
  ["Monthly", "Daily"],
  ["12 months", "Weekly"],
  ["For developers", "Goals"],
  ["per developer each month", ""],
  ["per developer for 12 months", ""],
  [
    "For specific hooks and API calls, see the",
    "For setup instructions, read the",
  ],
  ["documentation", "MCP guide"],
  ["Give the next agent", "What did you"],
  ["a place to start.", "learn today?"],
  ["Read the docs", "Start a daily report"],
  ["Try the demo", "Open workspace"],
  ["Adding this week's numbers", "Collecting this week’s entries"],
  ["Sent to the team", "Ready to review"],
]);
const starts = [
  [
    "Take over a sample review.",
    "You met your time goal. Give directions for an unfamiliar route, then choose how it went.",
  ],
  [
    "Sign in and column order",
    "Your daily report and tracker show three practice sessions. ",
  ],
  [
    "The next session starts with",
    "Your report tells you where you got stuck. Your tracker shows how often you came back. Applied IQ gives you a problem to try next.",
  ],
  [
    "Try a sample policy",
    "Try sorting a set of fictional reports. Move the line to find longer entries, or pick a theme to include shorter ones.",
  ],
  [
    "Connect a coding agent",
    "Ask for a draft of today’s report, a comparison of two weeks or a question about a topic you studied. Set access for each assistant separately.",
  ],
  [
    "Compare the monthly price",
    "Pick a daily activity or switch to a weekly review.",
  ],
  [
    "See how to capture your first session",
    "Save one detail you want to remember and one thing to try tomorrow.",
  ],
];

function visit(node, callback, scope = "") {
  if (!node || typeof node.type !== "string") return;
  if (node.type === "FunctionDeclaration") scope = node.id.name;
  if (callback(node, scope)) return;
  for (const child of Object.values(node)) {
    if (Array.isArray(child))
      for (const element of child) visit(element, callback, scope);
    else if (child && typeof child === "object") visit(child, callback, scope);
  }
}
const prop = (node, name) =>
  node.properties.find((p) => p.key?.name === name || p.key?.value === name)
    ?.value;
const logo = `function Xk({size=24,className}) {
  const h=Fe().createElement;
  return h("svg",{width:size,height:size,viewBox:"0 0 32 32",fill:"none",className,"aria-hidden":true},
    h("path",{d:${stringify(mark.pages)},fill:"currentColor"}),
    h("path",{d:${stringify(mark.pencil)},stroke:"var(--background)",strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round"}));
}`;
export function adapt(source) {
  const tree = parse(source, { ecmaVersion: "latest" });
  const edits = [],
    touched = new Set();
  const replace = (node, value) => {
    if (!node) throw Error("Theme slot is missing");
    edits.push([node.start, node.end, value]);
  };
  function fields(node, values) {
    for (const [key, value] of Object.entries(values))
      replace(prop(node, key), stringify(value));
  }
  visit(tree, (node, fn) => {
    if (node.type === "VariableDeclarator" && node.id.name) {
      const key = node.id.name;
      if (Object.hasOwn(data, key)) {
        replace(node.init, stringify(data[key]));
        touched.add(key);
        return true;
      }
      if (["Bk", "U6"].includes(key)) {
        const cards = key === "Bk" ? content.capabilities : content.connections;
        if (cards.length !== node.init.elements.length)
          throw Error("Unexpected number of cards");
        cards.forEach((item, i) => fields(node.init.elements[i], item));
        touched.add(key);
        return true;
      }
      if (key === "B6") {
        for (const [key, section] of Object.entries(content.menu)) {
          const item = prop(node.init, key);
          fields(prop(item, "feature"), section.feature);
          section.links.forEach(([label, body, href], i) =>
            fields(prop(item, "links").elements[i], { label, body, href }),
          );
        }
        touched.add(key);
        return true;
      }
    }
    // The theme subscribes through useSyncExternalStore. Share the app
    // preference, including cross-tab changes, with the original hook.
    if (
      fn === "l3" && node.type === "MemberExpression" && node.property.name === "matches" &&
      node.object.arguments?.[0]?.value === "(prefers-reduced-motion: reduce)"
    ) {
      replace(node, "reportsMotion.motionOff()");
      touched.add("introMotion");
      return true;
    }
    // Mount the theme's renderer only when motion is enabled. Re-evaluate
    // the effect as the app or system preference changes in either direction.
    if (
      fn === "wD" && node.type === "CallExpression" &&
      node.arguments[1]?.type === "ArrayExpression" && !node.arguments[1].elements.length &&
      source.slice(node.start, node.end).includes('getContext("webgl2"')
    ) {
      replace(node.arguments[1], "[a]");
      touched.add("motionRefresh");
    }
    if (
      fn === "wD" && node.type === "ConditionalExpression" &&
      node.consequent?.callee?.name === "xD" && node.test.right?.callee?.property?.name === "getContext"
    ) {
      const text = (part) => source.slice(part.start, part.end);
      const [canvas, options] = node.consequent.arguments;
      replace(node, text(node.test.left) + "?reportsMotion.createJournal(" + text(canvas) + "," +
        text(options) + "," + text(node.test.right.arguments[1]) + ",xD):null");
      touched.add("heroMotion");
      return true;
    }
    // The next section starts less than 160 px below the sticky scene.
    // Stop its simulation when the last visible pixel has left the viewport.
    if (fn === "xD" && node.type === "Property" && node.key.name === "rootMargin") {
      replace(node.value, '"0px"');
      touched.add("sceneBounds");
      return true;
    }
    // Replace the closing background painter in its existing theme slot.
    if (fn === "T2" && node.type === "CallExpression" &&
        node.arguments[0]?.name === "fa" && node.arguments[1]?.type === "ObjectExpression" &&
        prop(node.arguments[1], "painter")?.name === "n2") {
      replace(node, '(0,Yi.jsx)("canvas",{className:"rq-field","aria-hidden":true})');
      touched.add("closingField");
      return true;
    }
    if (node.type === "FunctionDeclaration") {
      const functions = {
        NB: "function NB(update){return reportsMotion.observeMotion(update)}",
        UB: "function UB(){return reportsMotion.motionOff()}",
        pD: "async function pD(){return (" + journal.toString() + ")()}",
        cv: "function cv(y,slot){return {height:Math.min(slot*.86,window.innerWidth*.68,550),centerY:y+slot*.5}}",
        Xk: logo,
        _3: "function _3(){return null}",
      };
      if (Object.hasOwn(functions, fn)) {
        replace(node, functions[fn]);
        touched.add(fn);
        return true;
      }
    }
    if (
      fn === "xD" &&
      node.type === "CallExpression" &&
      node.callee.property?.name === "setAttribute" &&
      node.arguments[0]?.value === "normal"
    ) {
      replace(node, 'me.setAttribute("color",new Gn(K.colors,3))');
      touched.add("pageTone");
      return true;
    }
    if (
      fn === "xD" &&
      node.type === "CallExpression" &&
      node.callee.property?.name === "setIndex"
    ) {
      replace(
        node,
        "(" +
          source.slice(node.start, node.end) +
          ",me.computeVertexNormals(),v.vertexColors=true,v.color.setScalar(1))",
      );
      touched.add("pageNormal");
      return true;
    }
    if (
      fn === "AD" &&
      node.type === "Property" &&
      node.key.name === "toneFloor"
    ) {
      replace(node.value, "0");
      touched.add("ink");
      return true;
    }
    if (
      fn === "x3" &&
      node.type === "ObjectExpression" &&
      prop(node, "defaultTheme")
    ) {
      edits.push([node.start + 1, node.start + 1, 'forcedTheme:"dark",']);
      fields(node, {
        defaultTheme: "dark",
        enableSystem: false,
        storageKey: "reports-site-theme",
      });
      touched.add("dark");
      return true;
    }
    if (
      fn === "m1" &&
      node.type === "Property" &&
      node.key.name === "href" &&
      node.value.value === "/docs#hooks"
    ) {
      replace(node.value, 't==="monthly"?i.href:i.weeklyHref');
      touched.add("timeframe");
      return true;
    }
    if (
      fn === "m1" &&
      node.type === "MemberExpression" &&
      node.property.name === "cta"
    ) {
      replace(node, 't==="monthly"?i.cta:i.weeklyCTA');
      return true;
    }
    if (
      fn === "V6" &&
      node.type === "TemplateLiteral" &&
      node.quasis[0].value.cooked === "$"
    ) {
      replace(node, "t");
      touched.add("verb");
      return true;
    }
    if (
      fn === "M2" &&
      node.type === "TemplateLiteral" &&
      node.quasis.at(-1)?.value.cooked.endsWith(" lines")
    ) {
      replace(
        node,
        source.slice(node.start, node.end).replace(" lines", " words"),
      );
      return true;
    }
    // Keep the theme's three-state interaction. The first two rows show a
    // saved entry and a time goal. Only the third tests independent recall.
    if (fn === "KD" && node.type === "Property" && node.key.name === "children" &&
        node.value.type === "Identifier" && node.value.name === "c") {
      replace(node.value, 'u===0?"Saved":u===1?"Met":c==="Pass"?"Alone":c==="Fail"?"Guided":"Up next"');
      touched.add("practiceStatus");
      return true;
    }
    if (fn === "KD" && node.type === "Property" && node.key.name === "children" &&
        node.value.type === "Identifier" && node.value.name === "t") {
      replace(node.value, 't==="Hold"?"Try it":t==="Pass"?"Independent":"With help"');
      touched.add("practiceResult");
      return true;
    }
    if (node.type !== "Literal" || typeof node.value !== "string") return false;
    const value = node.value;
    let next =
      copy.get(value) ??
      starts.find(([prefix]) => value.startsWith(prefix))?.[1];
    if (fn === "UD" && value === "#product")
      next = "/sign-up?redirect_url=%2Freports%2Fdaily";
    if (fn === "YD" && value === "/#product") next = "/sign-up";
    if (value === "Try a handoff")
      next = fn === "UD" ? "Start a daily report" : "Get started";
    if (fn === "T2" && value === "/docs") next = "/reports/daily";
    if (fn === "T2" && value === "#product") next = "/today";
    if (next !== undefined) replace(node, stringify(next));
    return false;
  });
  for (const slot of [
    ...Object.keys(data),
    "Bk",
    "U6",
    "B6",
    "pD",
    "Xk",
    "cv",
    "_3",
    "closingField",
    "practiceStatus",
    "practiceResult",
    "NB",
    "UB",
    "heroMotion",
    "motionRefresh",
    "sceneBounds",
    "introMotion",
    "pageTone",
    "pageNormal",
    "ink",
    "dark",
    "timeframe",
    "verb",
  ])
    if (!touched.has(slot)) throw Error("Theme version mismatch in " + slot);
  let current = source.length;
  const pieces = [];
  for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0])) {
    if (end > current) throw Error("Duplicate theme slot");
    pieces.push(source.slice(end, current), value);
    current = start;
  }
  pieces.push(source.slice(0, current));
  return pieces.reverse().join("").replaceAll("data-hand-", "data-journal-");
}
