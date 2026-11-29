import { createPackageApi } from '../../server/packages-api.mjs'

export default createPackageApi({ env: process.env })

export const config = {
  path: [
    '/api/packages', '/api/admin/packages', '/api/admin/packages/:id', '/api/admin/packages/:id/publish',
    '/api/marketing-packages', '/api/admin/marketing-packages', '/api/admin/marketing-packages/:id',
    '/api/admin/marketing-packages/:id/publish', '/api/admin/auth/:action',
  ],
}
