# Beebud

Single-apiary weather HUD. Use Node.js and npm (`nix develop`), SvelteKit 3, Svelte 5 runes, strict TypeScript 7 and Biome. Use `node:test` and explicit `.ts` imports for modules run by Node.

- Run `npm ci`, then `npm run dev`. Set `APIARY_LAT` and `APIARY_LON` in `.env`. Never expose coordinates in client data, logs, tests or docs. Use synthetic fixtures.
- Keep weather loading in `src/routes/+layout.server.ts`, caching in `src/lib/server/` and pure calculations in `src/lib/utils/`. Validate Open-Meteo responses with Zod before use. Fail closed with `Weather API failed`.
- Use apiary-local time. MET Norway supplies today; prefer ICON through D+4 and ECMWF thereafter. Fall back only to a complete ensemble day. Keep seasonal gates in `signals.ts`.
- Use callback props, scoped CSS and `src/app.css` tokens. Preserve hard borders, uppercase mono labels, signal colors and touch-sized controls.
- Run `npm run check`, `npm test`, `npm run lint` and `npm run build` before handoff. Keep regression tests focused on decisions, boundaries and failure modes.
