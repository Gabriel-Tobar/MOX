/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  experimental: {
    // Importa só os ícones/componentes usados de cada módulo em vez do pacote inteiro — bundles menores, páginas mais rápidas.
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
};

export default nextConfig;
