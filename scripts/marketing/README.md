# Reports marketing site

The public home and connection guide use the release distributed on the owner's live Poggle site. The checkout of `markdown` did not contain that deployed React Bits Pro theme. Keep the paid release and generated distribution out of Git.

## Reproduce a build

Use Node 22.12 or later. After installing dependencies, set either `REPORTS_THEME_DIR` to the private directory containing the owner's three release files or `REPORTS_THEME_ORIGIN` to their HTTPS base URL. Both settings work in `.env.local`. The directory takes precedence. Use `npm run theme` to regenerate the site after a copy or model change. Development and production builds also run this command.

1. The build verifies the JS, CSS, and font by SHA-256 before processing them. Unknown releases fail closed.
2. The adapter replaces specific data slots and the hero mesh. The original React components, motion, scroll calculations, canvas effects, menu, examples, and mobile layout run in Reports.
3. The same React root generates the initial HTML and hydrates in the browser. The self-contained static pages at `/`, `/welcome`, and `/connect` load assets from the Reports origin. They have no workspace provider or personal data.
4. Use `REPORTS_URL=http://127.0.0.1:3070 python tests/marketing.py` against a running server with Playwright Chromium and WebKit. The tests cover both the animation and reduced motion, menu navigation, interactive controls, and network isolation.

Keep an access-controlled copy of this exact release. When the owner changes versions, recheck the component slots, source hashes, React version, renderer and fallbacks before switching. The environment flag `REPORTS_SITE_ONLY=1` isolates a marketing release during the account migration. It leaves production data functions unchanged and adds a service notice on the connection guide.
