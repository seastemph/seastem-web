const errorNames = new Set([
  'Error', 'MongoServerSelectionError', 'MongoTopologyClosedError', 'MongoNotConnectedError',
  'MongoNetworkError', 'MongoNetworkTimeoutError', 'MongoServerError', 'MongoParseError',
  'MongoInvalidArgumentError', 'MongoAPIError', 'MongoRuntimeError', 'MongoOperationTimeoutError',
  'MongoPoolClearedError', 'MongoPoolClosedError', 'MongoWaitQueueTimeoutError',
])
const systemCodes = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ENODATA', 'EAI_AGAIN',
  'ENETUNREACH', 'EHOSTUNREACH', 'EACCES', 'EPERM', 'ESERVFAIL',
  'CERT_HAS_EXPIRED', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT', 'ERR_TLS_CERT_ALTNAME_INVALID', 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR',
])
const topologyTypes = new Set(['Unknown', 'Single', 'ReplicaSetNoPrimary', 'ReplicaSetWithPrimary', 'Sharded', 'LoadBalanced'])
const syscalls = new Set(['querySrv', 'queryTxt', 'getaddrinfo', 'connect'])

// Never log raw error objects, messages, stacks, server addresses, or URI options.
export function databaseFailureDetails(error) {
  function describe(value, depth = 0) {
    const result = { name: errorNames.has(value?.name) ? value.name : 'Error' }
    if (Number.isSafeInteger(value?.code) || systemCodes.has(value?.code)) result.code = value.code
    if (syscalls.has(value?.syscall)) result.syscall = value.syscall
    if (value?.cause && depth < 3) result.cause = describe(value.cause, depth + 1)
    return result
  }
  const result = describe(error)
  if (topologyTypes.has(error?.reason?.type)) result.topology = error.reason.type
  if (error?.reason?.servers instanceof Map) {
    const unique = new Set()
    for (const server of error.reason.servers.values()) {
      if (server.error) unique.add(JSON.stringify(describe(server.error)))
      if (unique.size === 5) break
    }
    if (unique.size) result.serverErrors = [...unique].map(value => JSON.parse(value))
  }
  return result
}
