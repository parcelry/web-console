import { useState } from 'react'
import { listMovements, listStock, listWarehouses } from '../../api/inventory'
import type { StockItem } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { CustomerSelect, useCustomers } from '../../components/CustomerSelect'
import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import { EmptyState, ErrorState, Loading, Spinner } from '../../components/States'
import { Tabs } from '../../components/Tabs'
import { useAsync } from '../../hooks/useAsync'
import { useDebounced } from '../../hooks/useDebounced'
import { formatDateTime, formatNumber, humanize } from '../../utils/format'
import { AdjustStockDialog } from './AdjustStockDialog'
import { ReceiveStockDialog } from './ReceiveStockDialog'
import { ReorderPointDialog } from './ReorderPointDialog'

// TODO(WEB-742): reservations tab (GET /v1/reservations) so support can see what holds stock.
type TabId = 'stock' | 'movements'
const PAGE_SIZE = 50

export default function Inventory() {
  const { isStaff } = useAuth()
  const [tab, setTab] = useState<TabId>('stock')
  const [customerId, setCustomerId] = useState('')
  const [sku, setSku] = useState('')
  const [warehouse, setWarehouse] = useState('')
  const [receiving, setReceiving] = useState(false)
  const [adjusting, setAdjusting] = useState<StockItem | 'new' | null>(null)
  const [editing, setEditing] = useState<StockItem | null>(null)
  const [version, setVersion] = useState(0)
  const debouncedSku = useDebounced(sku.trim(), 300)

  const warehouses = useAsync((signal) => listWarehouses(signal), [])
  const refresh = () => setVersion((v) => v + 1)

  return (
    <>
      <PageHeader
        title="Inventory"
        actions={
          isStaff && (
            <>
              <button type="button" className="btn" onClick={() => setAdjusting('new')}>
                Adjust stock
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setReceiving(true)}>
                Receive stock
              </button>
            </>
          )
        }
      />

      <Tabs
        tabs={[
          { id: 'stock', label: 'Stock' },
          { id: 'movements', label: 'Movements' },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div className="toolbar">
        <input
          type="search"
          className="toolbar-search"
          placeholder="Filter by SKU"
          aria-label="Filter by SKU"
          value={sku}
          onChange={(e) => setSku(e.target.value)}
        />
        {tab === 'stock' && (
          <select aria-label="Filter by warehouse" value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
            <option value="">All warehouses</option>
            {warehouses.data?.map((w) => (
              <option key={w.code} value={w.code}>
                {w.code}
                {w.city ? ` – ${w.city}` : w.name ? ` – ${w.name}` : ''}
              </option>
            ))}
          </select>
        )}
        {isStaff && (
          <CustomerSelect value={customerId} onChange={setCustomerId} allLabel="All customers" aria-label="Filter by customer" />
        )}
      </div>

      {tab === 'stock' ? (
        <StockTable
          key={`stock-${version}`}
          sku={debouncedSku}
          warehouse={warehouse}
          customerId={customerId}
          isStaff={isStaff}
          onAdjust={setAdjusting}
          onEditReorder={setEditing}
        />
      ) : (
        <MovementsTable key={`mov-${version}`} sku={debouncedSku} customerId={customerId} isStaff={isStaff} />
      )}

      {receiving && (
        <ReceiveStockDialog
          warehouses={warehouses.data || []}
          defaultCustomerId={customerId}
          onClose={() => setReceiving(false)}
          onDone={() => {
            setReceiving(false)
            refresh()
          }}
        />
      )}
      {adjusting && (
        <AdjustStockDialog
          warehouses={warehouses.data || []}
          item={adjusting === 'new' ? null : adjusting}
          defaultCustomerId={customerId}
          onClose={() => setAdjusting(null)}
          onDone={() => {
            setAdjusting(null)
            refresh()
          }}
        />
      )}
      {editing && (
        <ReorderPointDialog
          item={editing}
          isStaff={isStaff}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null)
            refresh()
          }}
        />
      )}
    </>
  )
}

function useCustomerNames(isStaff: boolean): (id: string) => string {
  const { customers } = useCustomers(isStaff)
  return (id: string) => customers.find((c) => c.id === id)?.name || id.slice(0, 8)
}

interface StockTableProps {
  sku: string
  warehouse: string
  customerId: string
  isStaff: boolean
  onAdjust: (item: StockItem) => void
  onEditReorder: (item: StockItem) => void
}

function StockTable({ sku, warehouse, customerId, isStaff, onAdjust, onEditReorder }: StockTableProps) {
  const [offset, setOffset] = useState(0)
  const [filterKey, setFilterKey] = useState('')
  const key = `${sku}|${warehouse}|${customerId}`
  if (key !== filterKey) {
    setFilterKey(key)
    setOffset(0)
  }
  const customerName = useCustomerNames(isStaff)
  const stock = useAsync(
    (signal) =>
      listStock(
        { sku: sku || undefined, warehouse: warehouse || undefined, customer_id: customerId || undefined, limit: PAGE_SIZE, offset },
        signal,
      ),
    [sku, warehouse, customerId, offset],
  )

  if (stock.loading && !stock.data) return <div className="card"><Loading label="Loading stock…" /></div>
  if (stock.error) return <div className="card"><ErrorState title="Could not load stock" error={stock.error} onRetry={stock.reload} /></div>
  if (!stock.data || stock.data.items.length === 0) {
    return (
      <div className="card">
        <EmptyState
          title={sku || warehouse || customerId ? 'No stock matches your filters' : 'No stock yet'}
          message="Stock appears here once a receipt has been booked for a product."
        />
      </div>
    )
  }

  return (
    <div className="card card-flush">
      <table className="table">
        <thead>
          <tr>
            <th>SKU</th>
            {isStaff && <th>Customer</th>}
            <th>Warehouse</th>
            <th className="num">On hand</th>
            <th className="num">Reserved</th>
            <th className="num">Available</th>
            <th className="num">Reorder point</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {stock.data.items.map((item) => {
            const low = item.available <= item.reorder_point
            return (
              <tr key={`${item.customer_id}:${item.sku}:${item.warehouse_code}`}>
                <td className="mono">{item.sku}</td>
                {isStaff && <td>{customerName(item.customer_id)}</td>}
                <td>{item.warehouse_code}</td>
                <td className="num">{formatNumber(item.on_hand)}</td>
                <td className="num">{formatNumber(item.reserved)}</td>
                <td className="num">
                  {formatNumber(item.available)} {low && <span className="badge badge-warning">Low</span>}
                </td>
                <td className="num">{formatNumber(item.reorder_point)}</td>
                <td className="actions">
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => onEditReorder(item)}>
                    Reorder point
                  </button>
                  {isStaff && (
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => onAdjust(item)}>
                      Adjust
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <Pagination total={stock.data.total} limit={PAGE_SIZE} offset={offset} onChange={setOffset} />
    </div>
  )
}

const MOVEMENT_LABELS: Record<string, string> = {
  receipt: 'Receipt',
  adjustment: 'Adjustment',
  reserve: 'Reserved',
  release: 'Released',
  commit: 'Shipped',
  restock: 'Returned to stock',
}

function MovementsTable({ sku, customerId, isStaff }: { sku: string; customerId: string; isStaff: boolean }) {
  const [offset, setOffset] = useState(0)
  const [filterKey, setFilterKey] = useState('')
  const key = `${sku}|${customerId}`
  if (key !== filterKey) {
    setFilterKey(key)
    setOffset(0)
  }
  const customerName = useCustomerNames(isStaff)
  const movements = useAsync(
    (signal) =>
      listMovements({ sku: sku || undefined, customer_id: customerId || undefined, limit: PAGE_SIZE, offset }, signal),
    [sku, customerId, offset],
  )

  if (movements.loading && !movements.data) return <div className="card"><Loading label="Loading movements…" /></div>
  if (movements.error) {
    return <div className="card"><ErrorState title="Could not load movements" error={movements.error} onRetry={movements.reload} /></div>
  }
  if (!movements.data || movements.data.items.length === 0) {
    return (
      <div className="card">
        <EmptyState title="No movements" message="Receipts, adjustments and reservations are recorded here." />
      </div>
    )
  }

  return (
    <div className="card card-flush">
      {movements.loading && <Spinner small />}
      <table className="table">
        <thead>
          <tr>
            <th>When</th>
            <th>Type</th>
            <th>SKU</th>
            {isStaff && <th>Customer</th>}
            <th>Warehouse</th>
            <th className="num">Quantity</th>
            <th>Reference</th>
          </tr>
        </thead>
        <tbody>
          {movements.data.items.map((m) => (
            <tr key={m.id}>
              <td>{formatDateTime(m.created_at)}</td>
              <td>{MOVEMENT_LABELS[m.type] || humanize(m.type)}</td>
              <td className="mono">{m.sku}</td>
              {isStaff && <td>{m.customer_id ? customerName(m.customer_id) : '–'}</td>}
              <td>{m.warehouse_code}</td>
              <td className={m.quantity < 0 ? 'num neg' : 'num'}>
                {m.quantity > 0 ? '+' : ''}
                {formatNumber(m.quantity)}
              </td>
              <td>{m.reference || m.reason || <span className="muted">–</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination total={movements.data.total} limit={PAGE_SIZE} offset={offset} onChange={setOffset} />
    </div>
  )
}
