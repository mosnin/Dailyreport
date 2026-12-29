# Charts

These are the React registry components from [Bklit UI](https://github.com/bklit/bklit-ui) under the [MIT license](LICENSE-bklit). Keep the bundled attribution files when updating. The registry is configured in `components.json`. Install Bklit’s guidance with `npx skills add bklit/bklit-ui` and pull upstream components with `npx shadcn@latest add @bklit/<component>`. Review any overwrites before accepting.

Reports uses `Charts.tsx`, `CalendarTrend.tsx`, `Meter.tsx`, the ring components and the compact sparkline components. The line adapter maps dates to local noon and renders up to two comparison styles with assembled particles. It keeps missing observations empty. The horizontal bars use an explicit domain so percentages stay comparable. The heatmap accepts a custom fill scale and ignores cells outside each date range. Recheck the local domain, accessibility and interaction changes when refreshing the registry.
