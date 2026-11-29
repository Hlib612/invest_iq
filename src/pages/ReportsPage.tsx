import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAppSelector } from '@/app/hooks'
import { BalanceBar } from '@/components/BalanceBar'
import { selectTransactions } from '@/features/transactions/selectors'
import { useLoadTransactions } from '@/hooks/useLoadTransactions'
import type { TransactionType } from '@/types'
import './ReportsPage.css'

const CATEGORY_LABELS: Record<string, string> = {
  food: 'Продукти',
  transport: 'Транспорт',
  entertainment: 'Розваги',
  health: "Здоров'я",
  clothes: 'Одяг',
  utilities: 'Комунальні',
  sport: 'Спорт',
  cafe: 'Кафе',
  salary: 'ЗП',
  'extra-income': 'Дод. прибуток',
}

const monthFormatter = new Intl.DateTimeFormat('uk-UA', { month: 'long' })
const amountFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatAmount(amount: number) {
  return amountFormatter.format(amount).replaceAll(',', '\u00a0')
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100
}

function getCurrentMonthStart() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1)
}

function ReportsPage() {
  useLoadTransactions()
  const transactions = useAppSelector(selectTransactions)
  // За замовчуванням — поточний місяць
  const [period, setPeriod] = useState(getCurrentMonthStart)
  const [kind, setKind] = useState<TransactionType>('expense')
  const year = period.getFullYear()
  const month = period.getMonth()

  // Рахуємо щоразу з актуальних транзакцій зі стору, без мемоїзації
  const periodTransactions = transactions.filter((transaction) => {
    const date = new Date(transaction.date)
    return date.getFullYear() === year && date.getMonth() === month
  })

  let expenses = 0
  let income = 0
  const totals = new Map<string, number>()

  for (const transaction of periodTransactions) {
    if (transaction.type === 'expense') expenses += transaction.amount
    else income += transaction.amount

    if (transaction.type === kind) {
      const category = CATEGORY_LABELS[transaction.categoryId] ?? transaction.categoryId
      totals.set(category, (totals.get(category) ?? 0) + transaction.amount)
    }
  }

  expenses = roundMoney(expenses)
  income = roundMoney(income)
  const categoryTotals = [...totals.entries()]
    .map(([category, total]) => [category, roundMoney(total)] as const)
    .sort((first, second) => second[1] - first[1])

  const maxCategoryTotal = Math.max(...categoryTotals.map(([, total]) => total), 0)
  const monthName = monthFormatter.format(period).toLocaleUpperCase('uk-UA')

  function changeMonth(offset: number) {
    setPeriod((currentPeriod) => new Date(currentPeriod.getFullYear(), currentPeriod.getMonth() + offset, 1))
  }

  return (
    <main className="reports-page">
      <div className="reports-toolbar">
        <Link className="back-link" to="/dashboard">
          <span aria-hidden="true">←</span>
          Повернутись на головну
        </Link>
        <div className="period-picker" aria-label="Обраний період">
          <span className="period-caption">Поточний період</span>
          <div className="period-controls">
            <button
              className="period-arrow"
              type="button"
              aria-label="Попередній місяць"
              onClick={() => changeMonth(-1)}
            >
              ‹
            </button>
            <span className="period-label" aria-live="polite">
              {monthName} {year}
            </span>
            <button
              className="period-arrow"
              type="button"
              aria-label="Наступний місяць"
              onClick={() => changeMonth(1)}
            >
              ›
            </button>
          </div>
        </div>
      </div>

      <BalanceBar showReportsLink={false} />

      <section className="period-totals" aria-label="Підсумок за період">
        <p>
          Витрати:
          <strong className="expense-value">− {formatAmount(expenses)} грн.</strong>
        </p>
        <span className="totals-divider" aria-hidden="true" />
        <p>
          Доходи:
          <strong className="income-value">+ {formatAmount(income)} грн.</strong>
        </p>
      </section>

      <section className="report-card category-card" aria-labelledby="category-title">
        <div className="category-heading">
          <div className="report-tabs" role="tablist" aria-label="Тип транзакцій">
            <button
              id="expenses-tab"
              className={`report-tab${kind === 'expense' ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={kind === 'expense'}
              aria-controls="category-panel"
              onClick={() => setKind('expense')}
            >
              Витрати
            </button>
            <button
              id="income-tab"
              className={`report-tab${kind === 'income' ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={kind === 'income'}
              aria-controls="category-panel"
              onClick={() => setKind('income')}
            >
              Доходи
            </button>
          </div>
          <h1 id="category-title">Агрегація за категоріями</h1>
        </div>

        <div
          className="category-grid"
          id="category-panel"
          role="tabpanel"
          aria-labelledby={kind === 'expense' ? 'expenses-tab' : 'income-tab'}
        >
          {categoryTotals.length === 0 ? (
            <p className="empty-report">За цей період транзакцій немає</p>
          ) : (
            categoryTotals.map(([category, total]) => (
              <article className="category-item" key={category}>
                <div className={`category-icon${kind === 'income' ? ' category-icon-income' : ''}`} aria-hidden="true">
                  {category.slice(0, 1)}
                </div>
                <span className="category-name">{category}</span>
                <strong className="category-amount">{formatAmount(total)}</strong>
                <span className="category-track" aria-hidden="true">
                  <span
                    className={`category-fill${kind === 'income' ? ' category-fill-income' : ''}`}
                    style={{ width: `${(total / maxCategoryTotal) * 100}%` }}
                  />
                </span>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="report-card chart-card" aria-labelledby="chart-title">
        <div className="chart-heading">
          <h2 id="chart-title">
            {kind === 'expense' ? 'Витрати' : 'Доходи'} за категоріями
          </h2>
          <span>{monthName} {year}</span>
        </div>
        {categoryTotals.length === 0 ? (
          <p className="empty-report chart-empty">Немає даних для побудови діаграми</p>
        ) : (
          <div className="bar-chart" role="img" aria-label={`${kind === 'expense' ? 'Витрати' : 'Доходи'} за категоріями за ${monthName} ${year}`}>
            {categoryTotals.map(([category, total]) => {
              const height = Math.max((total / maxCategoryTotal) * 100, 4)

              return (
                <div className="bar-column" key={category}>
                  <span className="bar-value">{formatAmount(total)}</span>
                  <div className="bar-track">
                    <div className={`bar${kind === 'income' ? ' bar-income' : ''}`} style={{ height: `${height}%` }} />
                  </div>
                  <span className="bar-label">{category}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}

export default ReportsPage

