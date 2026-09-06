import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@gtmos/shared', '@gtmos/api'],
  typescript: { ignoreBuildErrors: false },
  experimental: { optimizePackageImports: ['lucide-react', 'recharts'] },
  agentRules: false,
}
export default nextConfig
