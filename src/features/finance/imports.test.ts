import { toCsv } from '@/lib/csv'
import { dateOnly, guessColumns, missingColumns, openingAliases, openingFields, openingRows, paymentAliases, paymentFields, paymentRows, readTable, tooManyRows } from './imports'

describe('statement import', () => {
  const mpesa = [
    'ORGANISATION STATEMENT,,,,,,',
    'Short code,174379,,,,,',
    'Receipt No.,Completion Time,Details,Paid In,Withdrawn,Other Party Info,A/C No.',
    'SAB1,2026-03-02 10:22:33,Pay Bill,"1,500.00",,254700000000 - JANE TEST,GAT-1',
    'SAB2,2026-03-02 11:00:00,Withdrawal,,-900.00,Bank,',
    'SAB3,02/03/2026,Pay Bill,200,,254700000001 - JOHN TEST,',
  ].join('\r\n')

  it('finds the headings under a statement’s preamble and matches the columns', () => {
    const table = readTable(mpesa, paymentAliases)!
    const map = guessColumns(table.header, paymentFields, paymentAliases)
    expect(map).toEqual({ received_on: 1, amount: 3, reference: 0, assessment_no: 6, payer_name: 5, payer_phone: null })
    expect(missingColumns(map, paymentFields)).toEqual([])

    const sent = paymentRows(table, map)
    expect(sent.rows).toEqual([
      { received_on: '2026-03-02', amount: '1,500.00', reference: 'SAB1', assessment_no: 'GAT-1', payer_name: '254700000000 - JANE TEST' },
      { received_on: '02/03/2026', amount: '200', reference: 'SAB3', assessment_no: '', payer_name: '254700000001 - JOHN TEST' },
    ])
    // The withdrawal is left out, and errors still name the right line of the file.
    expect([sent.lines, sent.skipped]).toEqual([[4, 6], 1])
  })

  it('leaves unknown headings to the person', () => {
    const table = readTable('When,How much\n2026-01-01,5', paymentAliases)!
    const map = guessColumns(table.header, paymentFields, paymentAliases)
    expect(missingColumns(map, paymentFields)).toEqual(['Date received', 'Amount', 'Reference'])
    expect(paymentRows(table, { ...map, received_on: 0, amount: 1 }).rows).toEqual([{ received_on: '2026-01-01', amount: '5' }])
    expect(readTable('Date,Amount\n', paymentAliases)).toBeNull()
  })

  it('keeps a credit in opening balances', () => {
    const table = readTable('Assessment No;Balance\nGAT-1;-300.50\nGAT-2;0', openingAliases)!
    expect(openingRows(table, guessColumns(table.header, openingFields, openingAliases)).rows).toEqual([
      { assessment_no: 'GAT-1', amount: '-300.50' },
      { assessment_no: 'GAT-2', amount: '0' },
    ])
  })

  it('drops the time, not the date', () => {
    expect([dateOnly('21-03-2026 10:22'), dateOnly('2026-03-21T10:22:33Z'), dateOnly('21/03/2026')]).toEqual(['21-03-2026', '2026-03-21', '21/03/2026'])
  })

  it('says how to split a file that is too long', () => {
    expect(tooManyRows(500, 500)).toBeNull()
    expect(tooManyRows(1201, 500)).toBe('This file has 1,201 rows, and at most 500 can be imported at a time. Split it into 3 files and import them one after another.')
  })
})

it('writes CSV that spreadsheets read as text, not formulas', () => {
  expect(toCsv([['Name', 'Owed'], ['=HYPERLINK("x")', -5.5], ['A, B', null]])).toBe('Name,Owed\r\n"\'=HYPERLINK(""x"")",-5.5\r\n"A, B",')
})
