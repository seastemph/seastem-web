import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = readFileSync(new URL('../integrations/contact-inquiries/Code.gs', import.meta.url), 'utf8')
const spreadsheetId = '1Ry-vLx7Wh4HqFof0ip199kVREVckS4idUZFDCUf4XF4'
const headers = ['ID', 'Full Name', 'Email Address', 'Phone Number', 'Business Name', 'Message', 'Date and Time']
const token = '724109ab7b10b7552319ec84c99c67a258676cc2feb0cdf265a5dac9fe294967'

const inquiry = {
  id: 'b1b93e12-9662-4355-a93c-5d8f5c560e80',
  form_name: 'contact',
  created_at: '2026-11-10T20:15:30Z',
  data: {
    'form-name': 'contact',
    name: 'Sample Visitor',
    email: 'visitor@example.test',
    phone: '+63 0912 000 0000',
    business: 'Test business',
    message: '=1+1\nPlease help with the website.',
  },
}

function receiver({ initialHeaders = headers, storedToken = token, missingSheet = false,
  noSheetsService = false, denyAccess = false, denyApi = false, lockBusy = false, writeFailure = false } = {}) {
  const cells = [initialHeaders.slice()]
  const writes = []
  const checks = { sheetOpens: 0, apiReads: 0 }
  let locked = false
  const lock = {
    waitLock() {
      if (lockBusy) throw new Error('Private lock error details')
      assert.equal(locked, false); locked = true
    },
    releaseLock() { assert.equal(locked, true); locked = false },
  }
  const sheet = {
    getSheetId: () => 0,
    getLastRow() {
      assert.equal(locked, true, 'check for duplicate IDs while holding the same lock as the write')
      return cells.length
    },
    getRange(row, column, height, width) {
      const values = cells.slice(row - 1, row - 1 + height).map(line => line.slice(column - 1, column - 1 + width))
      return {
        getDisplayValues: () => values,
        createTextFinder: text => ({
          matchEntireCell() { return this },
          matchCase() { return this },
          findNext() { return values.flat().includes(text) ? {} : null },
        }),
      }
    },
  }
  const book = { getSheetById: id => id === 0 && !missingSheet ? sheet : null }
  const services = {
    PropertiesService: { getScriptProperties: () => ({
      getProperty: key => key === 'INQUIRY_WEBHOOK_TOKEN' ? storedToken : null,
    }) },
    LockService: { getScriptLock: () => lock },
    SpreadsheetApp: { openById: id => {
      checks.sheetOpens++
      if (denyAccess) throw new Error('Private account authorization details')
      assert.equal(id, spreadsheetId); return book
    } },
    Sheets: { Spreadsheets: {
      get(id, options) {
        checks.apiReads++
        if (denyApi) throw new Error('Private API authorization details')
        assert.equal(id, spreadsheetId)
        assert.deepEqual(structuredClone(options), { fields: 'spreadsheetId' })
        return { spreadsheetId }
      },
      batchUpdate({ requests }, id) {
        if (writeFailure) throw new Error('Private message and credential details')
        assert.equal(id, spreadsheetId)
        assert.equal(locked, true)
        for (const request of requests) {
          assert.deepEqual(Object.keys(request), ['appendCells'])
          assert.equal(request.appendCells.sheetId, 0)
          for (const row of request.appendCells.rows) {
            const values = structuredClone(row.values)
            writes.push(values)
            cells.push(values.map(cell => {
              const entered = cell.userEnteredValue || {}
              return entered.stringValue ?? entered.numberValue ?? ''
            }))
          }
        }
      },
    } },
    ContentService: {
      MimeType: { JSON: 'application/json', TEXT: 'text/plain' },
      createTextOutput: text => ({ text, setMimeType() { return this } }),
    },
  }
  if (noSheetsService) delete services.Sheets
  const sandbox = vm.createContext(services)
  vm.runInContext(source, sandbox, { filename: 'Code.gs' })
  function deliverRaw(contents, path = token) {
    try {
      return sandbox.doPost({ pathInfo: path, postData: { contents, type: 'application/json' } })
    } finally {
      assert.equal(locked, false, 'the receiver must release the lock on every exit')
    }
  }
  function deliver(data, path = token) {
    return deliverRaw(JSON.stringify(data), path)
  }
  return { cells, writes, deliver, deliverRaw, checks }
}

test('writes the seven headers in order, preserving a literal message, telephone and Manila receipt time', () => {
  const { cells, deliver, writes } = receiver()
  assert.deepEqual(JSON.parse(deliver(inquiry).text), { ok: true, id: inquiry.id })
  assert.deepEqual(cells[0], headers)
  assert.equal(cells.length, 2)
  assert.deepEqual(cells[1].slice(0, 6), [
    inquiry.id, inquiry.data.name, inquiry.data.email, inquiry.data.phone, inquiry.data.business, inquiry.data.message,
  ])
  assert.deepEqual(writes[0][5].userEnteredValue, { stringValue: inquiry.data.message })
  const sheetsEpoch = Date.UTC(1899, 11, 30)
  const manilaWallTime = Date.UTC(2026, 10, 11, 4, 15, 30)
  assert.equal(typeof cells[1][6], 'number')
  assert.ok(Math.abs(cells[1][6] - (manilaWallTime - sheetsEpoch) / 86400000) < 1 / 86400000)
  assert.equal(writes[0][6].userEnteredFormat.numberFormat.type, 'DATE_TIME')
})

test('duplicate notifications append once, and a second inquiry from the same email appends separately', () => {
  const { cells, deliver } = receiver()
  deliver({ payload: inquiry })
  assert.deepEqual(JSON.parse(deliver(inquiry).text), { ok: true, id: inquiry.id })
  const second = structuredClone(inquiry)
  second.id = 'ae7939dd-6ca9-4f04-bec2-5436d42f428e'
  delete second.data.phone
  delete second.data.business
  deliver(second)
  assert.equal(cells.length, 3)
  assert.deepEqual(cells.slice(1).map(row => row[0]), [inquiry.id, second.id])
  assert.deepEqual(cells[2].slice(3, 5), ['', ''])
})

test('a newsletter subscription cannot become a contact inquiry', () => {
  const { writes, deliver } = receiver()
  const newsletter = {
    ...inquiry, form_name: 'newsletter', data: { 'form-name': 'newsletter', email: 'visitor@example.test' },
  }
  assert.equal(JSON.parse(deliver(newsletter).text).ignored, true)
  assert.equal(writes.length, 0)
})

test('a missing or incorrect secret cannot write a row', () => {
  const { deliver, cells } = receiver()
  for (const path of ['', 'c'.repeat(64)]) {
    assert.equal(JSON.parse(deliver(inquiry, path).text).ok, false)
  }
  assert.deepEqual(cells, [headers])
})

test('refuses an inquiry with an unusable submission timestamp or a blank message', () => {
  const { deliver, writes } = receiver()
  for (const invalid of [
    { ...inquiry, created_at: 'invalid' },
    { ...inquiry, data: { ...inquiry.data, message: '  ' } },
  ]) {
    assert.equal(JSON.parse(deliver(invalid).text).ok, false)
  }
  assert.equal(writes.length, 0)
})

test('stops before writing if Message and Date and Time are transposed', () => {
  const initialHeaders = [...headers.slice(0, 5), headers[6], headers[5]]
  const { deliver, cells } = receiver({ initialHeaders })
  assert.deepEqual(JSON.parse(deliver(inquiry).text), { ok: false, error: 'sheet_headers' })
  assert.deepEqual(cells, [initialHeaders])
})

test('authenticates the server-only body token at bare /exec and ignores it in stored cells', () => {
  const { deliver, cells } = receiver()
  const receipt = deliver({ webhook_token: token, ...inquiry }, '')
  assert.deepEqual(JSON.parse(receipt.text), { ok: true, id: inquiry.id })
  assert.equal(cells.length, 2)
  assert.equal(JSON.stringify(cells).includes(token), false)
})

test('an explicit invalid body token never falls back to a valid legacy path', () => {
  const { deliver, checks, cells } = receiver()
  for (const webhook_token of ['', 'c'.repeat(64), null, 123, {}, ['token']]) {
    assert.deepEqual(JSON.parse(deliver({ ...inquiry, webhook_token }, token).text), {
      ok: false, error: 'unauthorized',
    })
  }
  assert.equal(checks.sheetOpens, 0)
  assert.deepEqual(cells, [headers])
})

test('missing or malformed configured secrets reject requests before sheet access', () => {
  for (const storedToken of [undefined, '', 'not-a-token', token.toUpperCase()]) {
    // Use null for absent property so the fixture's default token cannot apply.
    const { deliver, checks } = receiver({ storedToken: storedToken ?? null })
    assert.equal(JSON.parse(deliver({ ...inquiry, webhook_token: token }, '').text).error, 'unauthorized')
    assert.equal(checks.sheetOpens, 0)
  }
})

test('malformed JSON and non-object requests return a fixed error without accessing the sheet', () => {
  const { deliverRaw, checks } = receiver()
  for (const contents of ['{', '', 'null', '[]', '123', '"private input"']) {
    assert.deepEqual(JSON.parse(deliverRaw(contents).text), { ok: false, error: 'invalid_request' })
  }
  assert.equal(checks.sheetOpens, 0)
})

test('optional phone and business values must be strings when supplied', () => {
  const { deliver, writes } = receiver()
  for (const field of ['phone', 'business']) {
    for (const value of [null, 123, {}, []]) {
      const receipt = deliver({ ...inquiry, data: { ...inquiry.data, [field]: value } })
      assert.equal(JSON.parse(receipt.text).error, 'invalid submission')
    }
  }
  assert.equal(writes.length, 0)
})

test('authenticated configuration checks validate headers and Sheets API access without writing', () => {
  const { deliver, cells, checks } = receiver()
  const receipt = deliver({ form_name: 'configuration-check', webhook_token: token }, '')
  assert.deepEqual(JSON.parse(receipt.text), { ok: true, ready: true })
  assert.deepEqual(checks, { sheetOpens: 1, apiReads: 1 })
  assert.deepEqual(cells, [headers])
})

test('configuration diagnostics require authentication', () => {
  const { deliver, checks } = receiver()
  const receipt = deliver({ form_name: 'configuration-check' }, '')
  assert.deepEqual(JSON.parse(receipt.text), { ok: false, error: 'unauthorized' })
  assert.deepEqual(checks, { sheetOpens: 0, apiReads: 0 })
})

test('configuration errors return fixed codes without exposing upstream details', () => {
  for (const [options, error] of [
    [{ missingSheet: true }, 'sheet_missing'],
    [{ initialHeaders: [] }, 'sheet_headers'],
    [{ noSheetsService: true }, 'sheets_service'],
    [{ denyAccess: true }, 'sheet_access'],
    [{ denyApi: true }, 'sheet_access'],
  ]) {
    const { deliver, writes } = receiver(options)
    const receipt = deliver({ form_name: 'configuration-check', webhook_token: token }, '')
    assert.deepEqual(JSON.parse(receipt.text), { ok: false, error })
    assert.equal(writes.length, 0)
  }
})

test('lock and write failures return fixed codes and release acquired locks', () => {
  for (const [options, error] of [
    [{ lockBusy: true }, 'sheet_busy'],
    [{ writeFailure: true }, 'script_failed'],
  ]) {
    const { deliver, writes } = receiver(options)
    assert.deepEqual(JSON.parse(deliver({ ...inquiry, webhook_token: token }, '').text), { ok: false, error })
    assert.equal(writes.length, 0)
  }
})
