import assert from 'node:assert/strict'
import test from 'node:test'
import { databaseFailureDetails } from '../server/packages-diagnostics.mjs'

test('connection diagnostics retain server-selection, DNS, and database auth codes', () => {
  const failure = Object.assign(new Error('private connection details'), {
    name: 'MongoServerSelectionError',
    reason: { type: 'ReplicaSetNoPrimary', servers: new Map([
      ['private-host', { error: Object.assign(new Error('credentials'), { name: 'MongoServerError', code: 18 }) }],
    ]) },
  })
  assert.deepEqual(databaseFailureDetails(failure), {
    name: 'MongoServerSelectionError', topology: 'ReplicaSetNoPrimary',
    serverErrors: [{ name: 'MongoServerError', code: 18 }],
  })
  assert.deepEqual(databaseFailureDetails(Object.assign(new Error('DNS failure'), {
    code: 'ENOTFOUND', syscall: 'querySrv', hostname: 'private-host',
  })), { name: 'Error', code: 'ENOTFOUND', syscall: 'querySrv' })
})

test('diagnostics exclude private messages, stacks, addresses, and unknown metadata', () => {
  const secret = 'mongodb://private-user:private-password@private-host'
  const error = Object.assign(new Error(secret), {
    name: secret, code: secret, syscall: secret,
    cause: Object.assign(new Error(secret), { name: 'MongoNetworkError', code: 'ECONNRESET' }),
    reason: { type: secret, servers: new Map([[secret, { error: Object.assign(new Error(secret), { code: 13 }) }]]) },
  })
  const details = databaseFailureDetails(error)
  assert.equal(JSON.stringify(details).includes('private-'), false)
  assert.deepEqual(details, {
    name: 'Error', cause: { name: 'MongoNetworkError', code: 'ECONNRESET' },
    serverErrors: [{ name: 'Error', code: 13 }],
  })
})

test('diagnostics bound circular causes and deduplicate replica errors', () => {
  const error = Object.assign(new Error('private'), { name: 'MongoNetworkError' })
  error.cause = error
  error.reason = { servers: new Map(Array.from({ length: 10 }, (_, index) => [index, { error }])) }
  const details = databaseFailureDetails(error)
  assert.equal(details.serverErrors.length, 1)
  assert.equal(details.cause.cause.cause.cause, undefined)
})
