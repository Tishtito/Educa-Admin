import {
  draftErrors,
  draftInput,
  draftOf,
  emptyDraft,
  errorsOfItem,
  itemsFor,
  parseAmount,
  sameDraft,
  sumAmounts,
  targetError,
  toggleGrade,
  totalsColumns,
  type ItemAmount,
  type ItemDraft,
  type StructureDraft,
} from './structure'
import type { FeeStructure } from './types'

const amount = (overrides: Partial<ItemAmount>): ItemAmount => ({ fee_category_id: 3, term_id: 1, amount: 1000, residence: null, fee_student_category_id: null, is_optional: false, ...overrides })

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
  const terms = [1, 2]
  const named = (id: number) => (id === 9 ? 'Staff children' : `Category ${id}`)
  const table = (items: ItemAmount[]) => totalsColumns(items, named).map((c) => [c.label, ...terms.map((t) => c.total(items.filter((i) => i.term_id === t))), c.total(items)])

  it('is one column when everybody pays the same', () => {
    expect(table([amount({}), amount({ term_id: 2, amount: 0.5 })])).toEqual([['Every pupil', 1000, 0.5, 1000.5]])
  })

  it('splits day and boarding, and keeps optional items apart', () => {
    const items = [amount({ amount: 10000 }), amount({ fee_category_id: 4, amount: 9000, residence: 'boarding' }), amount({ fee_category_id: 5, amount: 3000, is_optional: true })]
    expect(table(items)).toEqual([
      ['Day pupil', 10000, 0, 10000],
      ['Boarder', 19000, 0, 19000],
      ['Optional', 3000, 0, 3000],
    ])
  })

  it('lets a category’s charge replace the one for every pupil, only for its fee type and term', () => {
    const items = [
      amount({ amount: 10000 }),
      amount({ amount: 10000, term_id: 2 }),
      amount({ fee_category_id: 4, amount: 2000 }),
      amount({ amount: 5000, fee_student_category_id: 9 }),
    ]
    expect(table(items)).toEqual([
      ['Other pupils', 12000, 10000, 22000],
      ['Staff children', 7000, 10000, 17000],
    ])
  })

  it('replaces only for pupils the category’s charge applies to, and never with an optional item', () => {
    const items = [
      amount({ amount: 10000 }),
      amount({ amount: 5000, fee_student_category_id: 9, residence: 'boarding' }),
      amount({ amount: 100, fee_student_category_id: 9, is_optional: true }),
    ]
    expect(itemsFor(items, { residence: 'day', categoryId: 9 }).map((i) => i.amount)).toEqual([10000])
    expect(itemsFor(items, { residence: 'boarding', categoryId: 9 }).map((i) => i.amount)).toEqual([5000])
    expect(totalsColumns(items, named).map((c) => c.label)).toEqual(['Day pupil', 'Boarder', 'Staff children, day pupil', 'Staff children, boarder', 'Optional'])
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
