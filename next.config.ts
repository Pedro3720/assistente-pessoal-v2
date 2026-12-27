import type { NextConfig } from "next";

// A CSP das páginas sai do middleware (src/lib/csp.ts), com um código novo por resposta. Aqui fica só a da página
// offline, um arquivo estático que o service worker guarda.
const offlineCsp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

// Cabeçalhos de segurança aplicados a todas as respostas.
const securityHeaders = [
  // Força HTTPS por 2 anos (a Vercel já redireciona http->https; isto memoriza no browser).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Permissions-Policy",
    // Desliga recursos que a app não usa; mantém WebAuthn (Face ID do cofre) para a própria origem.
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), interest-cohort=(), publickey-credentials-get=(self)",
  },
];

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "qlqewlrzjlbwrybwrimt.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Caminhos com cara de imagem não passam pelo middleware: se algum devolver HTML (404), nada nele roda.
        source: "/:path*.(svg|png|jpg|jpeg|gif|webp)",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" }],
      },
      {
        source: "/offline.html",
        headers: [{ key: "Content-Security-Policy", value: offlineCsp }],
      },
    ];
  },
};

export default nextConfig;
