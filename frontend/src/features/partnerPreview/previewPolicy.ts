/** CSP utilisée par la simulation locale et par les aperçus statiques distants. */
export const previewCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  // Photos publiques du catalogue existant ; aucun autre hôte d'image externe.
  "img-src 'self' data: blob: https://res.cloudinary.com/dxk2lvcjy/image/upload/",

  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'self'",
].join('; ');

/** Vite HMR uniquement en développement ; le build distant n'autorise pas ces sockets. */
export const previewDevCsp = previewCsp
  .replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' 'unsafe-eval'")
  .replace("connect-src 'self'", "connect-src 'self' wss://*.e2b.app ws://localhost:* ws://127.0.0.1:*");
