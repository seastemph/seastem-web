import { createPackageApi } from '../../server/packages-api.mjs'

export default createPackageApi({ env: process.env })

export const config = {
  path: [
    '/api/packages', '/api/admin/packages', '/api/admin/packages/:id', '/api/admin/packages/:id/publish',
    '/api/marketing-packages', '/api/admin/marketing-packages', '/api/admin/marketing-packages/:id',
    '/api/admin/marketing-packages/:id/publish', '/api/admin/auth/:action',
    '/api/portfolio', '/api/portfolio/:slug', '/api/portfolio-images/:id',
    '/api/admin/portfolio', '/api/admin/portfolio/:id', '/api/admin/portfolio/:id/:action',
    '/api/admin/portfolio-images', '/api/admin/portfolio-images/:id',
  ],
}
