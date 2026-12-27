import { visibleNavigation, type NavViewer } from '@/app/navigation'
import type { Permission } from './permissions'
import { hasModule } from './modules'

const viewer = (permissions: Permission[], school: NavViewer['school'], isPlatformAdmin = false): NavViewer => ({
  can: (...asked) => asked.some((p) => permissions.includes(p)),
  school,
  isPlatformAdmin,
})

const links = (v: NavViewer) => visibleNavigation(v).flatMap((section) => section.items.map((item) => item.to))

describe('add-ons', () => {
  it('fails closed without a school or its list of modules', () => {
    expect(hasModule(null, 'finance')).toBe(false)
    expect(hasModule({}, 'finance')).toBe(false)
    expect(hasModule({ modules: [] }, 'finance')).toBe(false)
    expect(hasModule({ modules: ['finance'] }, 'finance')).toBe(true)
  })

  it('shows finance only with both the module and the permission', () => {
    const has = { modules: ['finance'] }
    expect(links(viewer(['view_finance'], has))).toContain('/finance/structures')
    expect(links(viewer(['view_finance'], { modules: [] })).filter((to) => to.startsWith('/finance'))).toEqual([])
    expect(links(viewer(['view_students'], has)).filter((to) => to.startsWith('/finance'))).toEqual([])
  })

  it('goes by the opened school for a superadmin, and hides finance before one is chosen', () => {
    expect(links(viewer(['view_finance'], { modules: ['finance'] }, true))).toContain('/finance/approvals')
    expect(links(viewer(['view_finance'], { modules: [] }, true))).not.toContain('/finance/approvals')
    expect(links(viewer(['view_finance'], null, true))).not.toContain('/finance/approvals')
  })

  it('starts a bursar on finance, or on settings when the school has no finance', () => {
    expect(links(viewer(['view_finance'], { modules: ['finance'] }))[0]).toBe('/finance/structures')
    expect(links(viewer(['view_finance'], { modules: [] }))).toEqual(['/settings'])
  })
})
