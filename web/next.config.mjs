import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
/** @type {import('next').NextConfig} */
export default {
  // The pages share types and rules with the server, which lie beside this folder.
  turbopack: { root },
  outputFileTracingRoot: root,
  poweredByHeader: false,
  devIndicators: false,
  // "bun run typecheck" does this for the server and the pages together.
  typescript: { ignoreBuildErrors: true },
  // A page holds no data, so the browser may keep it while somebody moves around.
  experimental: { staleTimes: { dynamic: 3600, static: 3600 } }
};
