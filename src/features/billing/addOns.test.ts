import { formatKes } from '@/lib/format'
import { describeModuleChange, moduleSetting, priceError, priceSummary, priceWith, settingChanged, settingError, settingPrice, typedPrice, wholeShillings } from './addOns'

const finance = (price_kes: number | null) => ({ module: 'finance', name: 'Finance', price_kes })

describe('price summary', () => {
  it('shows base, add-ons and the total the API works out', () => {
    expect(priceSummary({ price_kes: 12000, cycle_price_kes: 17000, modules: [finance(5000)] })).toEqual({
      base: 12000,
      addOns: [{ module: 'finance', name: 'Finance', price: 5000 }],
      total: 17000,
    })
  })

  it('has no total until the base price is set, whatever the add-ons cost', () => {
    expect(priceSummary({ price_kes: null, cycle_price_kes: null, modules: [finance(5000)] }).total).toBeNull()
    expect(priceWith({ price_kes: null, modules: [] }, 'finance', { enabled: true, price: '5000' })).toBeNull()
  })

  it('takes the base as the total from an API without add-ons', () => {
    expect(priceSummary({ price_kes: 12000 })).toEqual({ base: 12000, addOns: [], total: 12000 })
  })

  it('works out what a change would cost', () => {
    const subscription = { price_kes: 12000, modules: [finance(5000)] }
    expect(priceWith(subscription, 'finance', { enabled: true, price: '6000' })).toBe(18000)
    expect(priceWith(subscription, 'finance', { enabled: true, price: '' })).toBe(12000)
    expect(priceWith(subscription, 'finance', { enabled: false, price: '6000' })).toBe(12000)
  })
})

describe('module setting', () => {
  it('tells an add-on included at no charge from one the school does not have', () => {
    expect(moduleSetting({ modules: [finance(null)] }, 'finance')).toEqual({ enabled: true, price: '' })
    expect(moduleSetting({ modules: [] }, 'finance')).toEqual({ enabled: false, price: '' })
    expect(settingPrice({ enabled: true, price: '' })).toBeNull()
  })

  it('asks for a reason only when something changes', () => {
    expect(settingChanged({ enabled: true, price: '5000' }, { enabled: true, price: '5000' })).toBe(false)
    expect(settingChanged({ enabled: true, price: '5000' }, { enabled: true, price: '' })).toBe(true)
    // A price left over from switching it on and off again is not a change.
    expect(settingChanged({ enabled: false, price: '' }, { enabled: false, price: '5000' })).toBe(false)
  })
})

describe('history', () => {
  const side = (enabled: boolean, module_price_kes: number | null = null) => ({ module: 'finance', enabled, module_price_kes })

  it('says in words what changed', () => {
    expect(describeModuleChange(side(false), side(true, 5000))).toBe('Finance added: KES 5,000')
    expect(describeModuleChange(side(false), side(true))).toBe('Finance added: Included')
    expect(describeModuleChange(side(true, 5000), side(true, 6000))).toBe('Finance price: KES 5,000 → KES 6,000')
    expect(describeModuleChange(side(true, 5000), side(false))).toBe('Finance removed')
  })
})

it('shows cents only when there are some', () => {
  expect(formatKes(12000)).toBe('KES 12,000')
  expect(formatKes(12000.5)).toBe('KES 12,000.50')
  expect(formatKes(null)).toBe('—')
})

describe('typed prices', () => {
  it('never turns cents into thousands', () => {
    expect(typedPrice('KES 1500.50')).toBe('1500.50')
    expect(wholeShillings('1500.50')).toBeNull()
    expect(wholeShillings('1,500')).toBe(1500)
    expect(priceError('1500.50', 'zero')).toBe('Enter whole shillings, for example 1500.')
    expect(priceError(typedPrice('-5'), 'zero')).toBe('Enter whole shillings, for example 1500.')
    expect(priceError('', 'zero')).toBeUndefined()
  })

  it('says how to make an add-on free, and does not take a mistake for free', () => {
    expect(settingError({ enabled: true, price: '0' })).toBe('Leave empty for free.')
    expect(settingError({ enabled: false, price: '0' })).toBeUndefined()
    // Otherwise the form would say "nothing has changed" instead of showing the mistake.
    expect(settingChanged({ enabled: true, price: '' }, { enabled: true, price: '1500.50' })).toBe(true)
  })
})
