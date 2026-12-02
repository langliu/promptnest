type AuthBindings = typeof import('../env').default

declare namespace Cloudflare {
  interface Env extends AuthBindings {
    DB: D1Database
    IMAGES: R2Bucket
  }
}
