import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Web Analytics de Cloudflare: el proxy inyecta su beacon en cada página y este lo reporta a
 * cloudflareinsights.com. Es el único script de terceros permitido.
 */
const CLOUDFLARE_INSIGHTS_SCRIPT = "https://static.cloudflareinsights.com";
const CLOUDFLARE_INSIGHTS_REPORT = "https://cloudflareinsights.com";

/**
 * Política de contenido. Scripts del propio origen (Next inyecta scripts inline de
 * hidratación, por eso `'unsafe-inline'`; en desarrollo además `eval`) y el beacon de
 * Cloudflare. Las imágenes de sedes y canchas son URLs arbitrarias de los dueños, de ahí `https:`.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${CLOUDFLARE_INSIGHTS_SCRIPT}${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // El portal de pagos tokeniza la tarjeta directo con Wompi: el número nunca pasa por CanchaYa.
  `connect-src 'self' https://sandbox.wompi.co https://production.wompi.co ${CLOUDFLARE_INSIGHTS_REPORT}${isDevelopment ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDevelopment ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDevelopment
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Servidor autocontenido (.next/standalone): solo lleva las dependencias que usa en
  // ejecución, sin devDependencies ni TypeScript. Así se despliega el build de CI.
  output: "standalone",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Portadas subidas o generadas: el backend las guarda y este origen las sirve, así la
  // CSP (img-src 'self') las permite sin abrir http:// del backend.
  async rewrites() {
    const backendUrl = (process.env.BACKEND_URL ?? "http://localhost:3000").replace(/\/$/, "");
    return [{ source: "/uploads/events/:fileName", destination: `${backendUrl}/uploads/events/:fileName` }];
  },
};

export default nextConfig;
