# Applied IQ interface

## Surfaces

Use solid black (#000) for the application, its canvas and journal. The graph and its labels are the focus. Keep off-white text on black, subdued secondary copy, one-pixel neutral rules and flat charcoal controls. Reserve color for data, warnings and outcomes. Keep a text equivalent for color-coded statuses.

No gradients, translucent panels, backdrop blur, illuminated borders, animated backgrounds or splash artwork. Keep the dark theme fixed. Avoid oversized headings, decorative cards and ornamental icons. Use labels or a Lucide icon with a precise accessible name for each action.

## Curriculum

The compact header contains the workspace menu, Graph, Table, Pages, the report link and tools. On narrow screens retain the report and search controls. The canvas fills the remaining height. On desktop retain the resizable inspector. Use the mobile panel on narrow screens. Preserve pointer, keyboard, touch, reduced motion and canvas fallback behavior.

Edit the graph in the sibling educate project. Its scoped styles live in app/university.css. Run the synchronization script from this project, then test all eight layouts. Node fill can represent fields, mastery or monochrome. Keep labels legible and the background black at every zoom. Simulated data must always be labeled.

## Daily Report

Use the same header proportions, typography and background in the report editor, Today, Calendar and account forms. Constrain the editor to a single readable column. Use sections, concise headings, progress rules, focused input and a clear Save or Update action. Inline errors should preserve the work. The saved receipt appears only after a successful write. Keep dates, questions and navigation usable on a phone.

Use Inter Variable for body text and controls. Use tabular figures in numerical columns. Use Geist Mono for identifiers. Avoid relying on hover. Preserve visible keyboard focus. Avoid mandatory transitions and respect reduced motion.

## Files

- `app/globals.css` provides global tokens and font assignments.
- `app/reports.css` styles the report header, editor, date controls and shared surfaces.
- `app/workspace.css` styles the tracker list, customization controls, dialogs and Today graph.
- `components/bento/BentoCard.tsx` preserves legacy layout props while rendering plain sections.
- `components/university/app/university.css` is the generated copy of the scoped curriculum styles.
- `components/layout/ReportBar.tsx` and `lib/nav.ts` define report destinations.

Use the browser checks documented in README.md. Check desktop and phone widths, keyboard navigation, graph labels, table scrolling, saved responses, error recovery and the transition between the journal and graph.
