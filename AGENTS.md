# Plugin Factory

UI prototype built with React, Vite, TypeScript, and React Router. Keep routing client-side and data in `src/lib/data.ts`. Factory traces follow OpenTelemetry and W3C Trace Context; derive them in `src/lib/trace.ts`.

UI follows atomic design: `atoms` → `molecules` → `organisms` → `templates` → `pages`. Put primitives in `src/components/atoms`, composed controls in `src/components/molecules`, distinct sections in `src/components/organisms`, and page chrome in `src/components/templates`. Route screens live in `src/pages` and session state in `src/providers`.
