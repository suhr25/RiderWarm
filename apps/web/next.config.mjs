/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  reactStrictMode: true,
};
export default config;
