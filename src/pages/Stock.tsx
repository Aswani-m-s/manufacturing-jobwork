
import { useEffect, useState } from 'react'
import { RefreshCw, Package } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'

interface StockRow {
    [key: string]: unknown
}

interface Movement {
    id: string
    item_id: string
    location_type: string
    quantity_delta: number
    movement_type: string
    reason: string | null
    created_at: string
}

interface Item {
    id: string
    code: string
    name: string
    uom: string
}

interface StockData {
    stock: StockRow[]
    movements: Movement[]
    items: Item[]
}

function Stock() {
    const [stock, setStock] = useState<StockRow[]>([])
    const [movements, setMovements] = useState<Movement[]>([])
    const [items, setItems] = useState<Item[]>([])
    const [loading, setLoading] = useState(false)

    async function loadData(): Promise<StockData> {
        const [
            { data: stockData, error: stockError },
            { data: movementData, error: movementError },
            { data: itemData, error: itemError },
        ] = await Promise.all([
            supabase
                .from('stock_summary')
                .select('*'),

            supabase
                .from('stock_movements')
                .select(
                    'id, item_id, location_type, quantity_delta, movement_type, reason, created_at'
                )
                .order('created_at', { ascending: false })
                .limit(100),

            supabase
                .from('items')
                .select('id, code, name, uom'),
        ])

        if (stockError) throw stockError
        if (movementError) throw movementError
        if (itemError) throw itemError

        return {
            stock: (stockData || []) as StockRow[],
            movements: (movementData || []) as Movement[],
            items: (itemData || []) as Item[],
        }
    }

    function updateData(data: StockData) {
        setStock(data.stock)
        setMovements(data.movements)
        setItems(data.items)
    }

    async function fetchData() {
        setLoading(true)

        try {
            const data = await loadData()
            updateData(data)
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Unable to load stock data'

            toast.error(message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        let cancelled = false

        async function loadInitialData() {
            try {
                const data = await loadData()

                if (!cancelled) {
                    updateData(data)
                }
            } catch (error) {
                if (!cancelled) {
                    const message =
                        error instanceof Error
                            ? error.message
                            : 'Unable to load stock data'

                    toast.error(message)
                }
            }
        }

        void loadInitialData()

        return () => {
            cancelled = true
        }
    }, [])

    function getItem(itemId: string) {
        return items.find((item) => item.id === itemId)
    }

    function formatValue(value: unknown): string {
        if (
            value === null ||
            value === undefined ||
            value === ''
        ) {
            return '-'
        }

        if (typeof value === 'number') {
            return value.toLocaleString()
        }

        return String(value)
    }

    return (
        <div className="page-container">

            <div className="page-heading">
                <div>
                    <h1>Stock Management</h1>
                    <p>
                        View factory stock, subcontractor stock and stock movements.
                    </p>
                </div>

                <button
                    className="secondary-btn"
                    onClick={() => void fetchData()}
                    disabled={loading}
                >
                    <RefreshCw size={16} />
                    {loading ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {/* Current Stock */}

            <div className="table-card">

                <h2>
                    <Package size={19} />
                    Current Stock
                </h2>

                <div className="table-wrapper">

                    <table>
                        <thead>
                            <tr>
                                {stock.length > 0 ? (
                                    Object.keys(stock[0]).map((key) => (
                                        <th key={key}>
                                            {key.replaceAll('_', ' ')}
                                        </th>
                                    ))
                                ) : (
                                    <>
                                        <th>Item</th>
                                        <th>Location</th>
                                        <th>Quantity</th>
                                    </>
                                )}
                            </tr>
                        </thead>

                        <tbody>
                            {stock.length === 0 ? (
                                <tr>
                                    <td colSpan={3}>
                                        No stock records found.
                                    </td>
                                </tr>
                            ) : (
                                stock.map((row, index) => (
                                    <tr key={index}>
                                        {Object.entries(row).map(
                                            ([key, value]) => (
                                                <td key={key}>
                                                    {formatValue(value)}
                                                </td>
                                            )
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>

                </div>
            </div>

            {/* Stock Movement History */}

            <div className="table-card">

                <h2>Stock Movement History</h2>

                <div className="table-wrapper">

                    <table>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Item</th>
                                <th>Location</th>
                                <th>Movement</th>
                                <th>Quantity Change</th>
                                <th>Reason</th>
                            </tr>
                        </thead>

                        <tbody>
                            {movements.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        No stock movements found.
                                    </td>
                                </tr>
                            ) : (
                                movements.map((movement) => {
                                    const item = getItem(movement.item_id)

                                    return (
                                        <tr key={movement.id}>

                                            <td>
                                                {new Date(
                                                    movement.created_at
                                                ).toLocaleDateString()}
                                            </td>

                                            <td>
                                                {item
                                                    ? `${item.code} - ${item.name}`
                                                    : movement.item_id}
                                            </td>

                                            <td>
                                                {movement.location_type}
                                            </td>

                                            <td>
                                                {movement.movement_type}
                                            </td>

                                            <td>
                                                {Number(
                                                    movement.quantity_delta
                                                ).toLocaleString()}{' '}
                                                {item?.uom || ''}
                                            </td>

                                            <td>
                                                {movement.reason || '-'}
                                            </td>

                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>

                </div>
            </div>

        </div>
    )
}

export default Stock
