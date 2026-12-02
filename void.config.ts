import { defineConfig } from 'void/config'

export default defineConfig({
  cloudflare: {
    name: 'promptnest',
    main: '@tanstack/react-start/server-entry',
    compatibility_date: '2026-06-20',
    compatibility_flags: ['nodejs_compat'],
    workers_dev: true,
    preview_urls: true,
    d1_databases: [
      {
        binding: 'DB',
        database_name: 'promptnest-db',
        database_id: 'b121389b-040d-43b7-b749-b6012aaf3d55',
        migrations_dir: 'db/migrations',
      },
    ],
    r2_buckets: [{ binding: 'IMAGES', bucket_name: 'promptnest-images' }],
    observability: {
      enabled: true,
      logs: { head_sampling_rate: 1 },
      traces: { enabled: true, head_sampling_rate: 0.01 },
    },
  },
})
