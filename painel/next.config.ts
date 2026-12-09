import type { NextConfig } from 'next'

// O painel não serve nada do app do aluno: só as telas do super-admin e das academias.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'same-origin' }
      ]
    }]
  }
}

export default nextConfig
