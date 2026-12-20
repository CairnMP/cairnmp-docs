import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // The Docker image sets NEXT_OUTPUT=standalone to ship the small server in
  // .next/standalone. Without it, npm run start serves .next as usual.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  async redirects() {
    // The documentation home is /docs, as on docs.fivem.net.
    return [{ source: '/', destination: '/docs', permanent: false }];
  },
  async rewrites() {
    return [
      {
        source: '/docs/:path*.md',
        destination: '/llms.mdx/docs/:path*.md',
      },
      {
        source: '/docs/:path*.txt',
        destination: '/llms.mdx/docs/:path*.txt',
      },
    ];
  },
};

export default withMDX(config);
