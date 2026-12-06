import { Pie, PieChart, Tooltip, type TooltipContentProps } from 'recharts'
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import type { Category } from '@shared/types'
import type { CategoryTotal } from '../lib/calc'
import { formatMoney } from '../lib/money'
import { getLocale } from '../lib/locale'
import { seriesColor } from '../lib/palette'
import { useTheme } from '../lib/themeContext'
import { useI18n } from '../i18n'

export interface Slice {
  categoryId: string
  name: string
  total: number
  share: number
  fill: string
}

export function toSlices(
  totals: CategoryTotal[],
  categories: Category[],
  theme: 'light' | 'dark',
  unknownName: string,
): Slice[] {
  const byId = new Map(categories.map((c) => [c.id, c]))
  return totals.map((t) => {
    const cat = byId.get(t.categoryId)
    return {
      categoryId: t.categoryId,
      name: cat?.name ?? unknownName,
      total: t.total,
      share: t.share,
      fill: seriesColor(cat?.color ?? 0, theme),
    }
  })
}

export const formatShare = (share: number) =>
  new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 1 }).format(share)

function renderTooltip(
  { active, payload }: TooltipContentProps<ValueType, NameType>,
  currency: string,
) {
  const s = payload?.[0]?.payload as Slice | undefined
  if (!active || !s) return null
  return (
    <div className="chart-tooltip">
      <strong>{s.name}</strong>
      <div className="num">
        {formatMoney(s.total, currency)} · {formatShare(s.share)}
      </div>
    </div>
  )
}

interface PieProps {
  totals: CategoryTotal[]
  categories: Category[]
  currency: string
  label: string
  size?: number
}

/** The pie itself. Identity is never color alone: callers render a legend table beside it. */
export function CategoryPie({ totals, categories, currency, label, size = 240 }: PieProps) {
  const theme = useTheme()
  const { t } = useI18n()
  const slices = toSlices(totals, categories, theme, t.common.unknownCategory)
  const summary = slices.map((s) => `${s.name} ${formatShare(s.share)}`).join(', ')

  return (
    <div className="pie-chart" role="img" aria-label={`${label}: ${summary}`}>
      <PieChart width={size} height={size} accessibilityLayer={false}>
        <Pie
          data={slices}
          dataKey="total"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius={size / 2 - 8}
          isAnimationActive={false}
        />
        <Tooltip content={(props) => renderTooltip(props, currency)} />
      </PieChart>
    </div>
  )
}

interface TableProps {
  totals: CategoryTotal[]
  categories: Category[]
  currency: string
  caption: string
}

/** Legend and table in one: swatch, name, amount and share for each category. */
export function CategoryTable({ totals, categories, currency, caption }: TableProps) {
  const theme = useTheme()
  const { t } = useI18n()
  const slices = toSlices(totals, categories, theme, t.common.unknownCategory)
  const sum = slices.reduce((a, s) => a + s.total, 0)
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t.common.category}</th>
            <th scope="col" className="right">
              {t.common.amount}
            </th>
            <th scope="col" className="right">
              {t.chart.share}
            </th>
          </tr>
        </thead>
        <tbody>
          {slices.map((s) => (
            <tr key={s.categoryId}>
              <th scope="row">
                <span className="cat-cell">
                  <span className="swatch" style={{ background: s.fill }} aria-hidden="true" />
                  {s.name}
                </span>
              </th>
              <td className="right num">{formatMoney(s.total, currency)}</td>
              <td className="right num">{formatShare(s.share)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>{t.common.total}</td>
            <td className="right num">{formatMoney(sum, currency)}</td>
            <td className="right num">{slices.length ? formatShare(1) : '—'}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
