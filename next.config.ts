import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  env: {
    NEXT_PUBLIC_PROFILE_BASE_URL: process.env.NEXT_PUBLIC_PROFILE_BASE_URL,
    VITE_MEMAP_BACKEND_API: process.env.VITE_MEMAP_BACKEND_API,
  },
};

export default nextConfig;
