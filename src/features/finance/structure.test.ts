import {
  draftErrors,
  draftInput,
  draftOf,
  emptyDraft,
  errorsOfItem,
  feeTotals,
  parseAmount,
  sameDraft,
  sumAmounts,
  targetError,
  toggleGrade,
  totalsTable,
  type ItemAmount,
  type ItemDraft,
  type StructureDraft,
} from './structure'
import type { FeeStructure } from './types'

const amount = (overrides: Partial<ItemAmount>): ItemAmount => ({ term_id: 1, amount: 1000, residence: null, fee_student_category_id: null, is_optional: false, ...overrides })

const item = (overrides: Partial<ItemDraft> = {}): ItemDraft => ({
  key: 'a',
  item_key: null,
  fee_category_id: 3,
  term_id: 1,
  description: '',
  amount: '12,500.50',
  due_on: '2026-01-15',
  residence: null,
  fee_student_category_id: null,
  is_optional: false,
  ...overrides,
})

const draft = (overrides: Partial<StructureDraft> = {}): StructureDraft => ({ ...emptyDraft(1), name: 'Lower primary', gradeIds: [4], items: [item()], ...overrides })

describe('amounts', () => {
  it('reads what people type and refuses the rest', () => {
    expect(parseAmount('12,500.50')).toBe(12500.5)
    expect(parseAmount(' 800 ')).toBe(800)
    for (const bad of ['', '0', '-5', '1.234', '12.', 'abc']) expect(parseAmount(bad)).toBeNull()
  })

  it('adds without floating point drift', () => {
    expect(sumAmounts([0.1, 0.2])).toBe(0.3)
  })
})

describe('totals', () => {
  const items = [
    amount({ amount: 10000 }),
    amount({ amount: 9000, residence: 'boarding' }),
    amount({ amount: 500, residence: 'day' }),
    amount({ amount: 700, fee_student_category_id: 9 }),
    amount({ amount: 3000, is_optional: true }),
    amount({ amount: 10000, term_id: 2 }),
  ]

  it('never adds what one family does not pay', () => {
    expect(feeTotals(items.filter((i) => i.term_id === 1))).toEqual({ day: 10500, boarding: 19000, category: 700, optional: 3000 })
  })

  it('totals each term and the year, and splits day and boarding only when they differ', () => {
    const terms = [
      { id: 1, name: 'Term 1' },
      { id: 2, name: 'Term 2' },
      { id: 3, name: 'Term 3' },
    ]
    const table = totalsTable(items, terms)
    expect(table.rows.map((row) => row.totals.day)).toEqual([10500, 10000, 0])
    expect(table.year.boarding).toBe(29000)
    expect(table.splitsResidence).toBe(true)
    expect(totalsTable([amount({})], terms)).toMatchObject({ splitsResidence: false, hasCategory: false, hasOptional: false })
  })
})

describe('validation', () => {
  it('passes a complete draft', () => {
    expect(draftErrors(draft())).toEqual({})
  })

  it('names what is missing with the keys the API uses', () => {
    const errors = draftErrors(draft({ name: ' ', gradeIds: [], items: [item(), item({ amount: '0', due_on: '' })] }))
    expect(Object.keys(errors).sort()).toEqual(['items.1.amount', 'items.1.due_on', 'name', 'targets'])
    expect(errorsOfItem(errors, 0)).toEqual([])
    expect(errorsOfItem(errors, 1)).toHaveLength(2)
  })

  it('places the API’s own errors, and does not mix item 1 with item 10', () => {
    const errors = { 'items.10.amount': 'Too much.', 'targets.0.grade_id': 'Not your grade.' }
    expect(errorsOfItem(errors, 1)).toEqual([])
    expect(errorsOfItem(errors, 10)).toEqual(['Too much.'])
    expect(targetError(errors)).toBe('Not your grade.')
  })
})

describe('targets', () => {
  it('drops the classes of a grade chosen whole', () => {
    const next = toggleGrade(draft({ gradeIds: [], classIds: [41, 42, 51] }), 4, [41, 42])
    expect(next.gradeIds).toEqual([4])
    expect(next.classIds).toEqual([51])
    expect(toggleGrade(next, 4, [41, 42]).gradeIds).toEqual([])
  })
})

describe('sending', () => {
  it('sends clean values, and an item_key only for items the API knows', () => {
    const input = draftInput(draft({ classIds: [51], items: [item(), item({ key: 'b', item_key: 'uuid-1', description: ' Bus ' })] }))
    expect(input.targets).toEqual([{ grade_id: 4 }, { class_id: 51 }])
    expect(input.items[0]).toEqual({
      fee_category_id: 3, term_id: 1, description: null, amount: 12500.5, due_on: '2026-01-15', residence: null, fee_student_category_id: null, is_optional: false,
    })
    expect(input.items[1]).toMatchObject({ item_key: 'uuid-1', description: 'Bus' })
    expect(input.items[1]).not.toHaveProperty('key')
  })

  it('opens a saved structure unchanged', () => {
    const structure = {
      academic_year_id: 1,
      name: 'Lower primary',
      notes: null,
      targets: [
        { grade_id: 4, class_id: null, name: 'Grade 4' },
        { grade_id: null, class_id: 51, name: 'Grade 5 Blue' },
      ],
      items: [],
    } as unknown as FeeStructure
    const opened = draftOf(structure)
    expect(opened).toMatchObject({ gradeIds: [4], classIds: [51], notes: '' })
    expect(sameDraft(opened, draftOf(structure))).toBe(true)
    expect(sameDraft(opened, { ...opened, name: 'Upper primary' })).toBe(false)
  })
})
