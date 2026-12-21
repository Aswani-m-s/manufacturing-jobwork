
import { useEffect, useState } from 'react'
import { Plus, Search, Pencil, Trash2, Package, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

interface Item {
    id: string
    code: string
    name: string
    item_type: string
    uom: string
    description: string | null
    is_active: boolean
    created_at: string
}

function Items() {
    const [items, setItems] = useState<Item[]>([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)

    const [form, setForm] = useState({
        code: '',
        name: '',
        item_type: 'Raw Material',
        uom: 'Nos',
        description: '',
        is_active: true,
    })

    async function fetchItems() {
        setLoading(true)

        const { data, error } = await supabase
            .from('items')
            .select('*')
            .order('created_at', { ascending: false })

        if (error) {
            toast.error(error.message)
        } else {
            setItems(data || [])
        }

        setLoading(false)
    }

    useEffect(() => {
        fetchItems()
    }, [])

    function openAddForm() {
        setEditingId(null)

        setForm({
            code: '',
            name: '',
            item_type: 'Raw Material',
            uom: 'Nos',
            description: '',
            is_active: true,
        })

        setShowForm(true)
    }

    function openEditForm(item: Item) {
        setEditingId(item.id)

        setForm({
            code: item.code,
            name: item.name,
            item_type: item.item_type,
            uom: item.uom,
            description: item.description || '',
            is_active: item.is_active,
        })

        setShowForm(true)
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()

        if (!form.code.trim() || !form.name.trim() || !form.uom.trim()) {
            toast.error('Please fill all required fields')
            return
        }

        const payload = {
            code: form.code.trim(),
            name: form.name.trim(),
            item_type: form.item_type,
            uom: form.uom.trim(),
            description: form.description.trim() || null,
            is_active: form.is_active,
        }

        const result = editingId
            ? await supabase
                .from('items')
                .update(payload)
                .eq('id', editingId)
            : await supabase
                .from('items')
                .insert(payload)

        if (result.error) {
            toast.error(result.error.message)
            return
        }

        toast.success(
            editingId
                ? 'Item updated successfully'
                : 'Item added successfully'
        )

        setShowForm(false)
        setEditingId(null)

        await fetchItems()
    }

    async function deleteItem(item: Item) {
        if (!window.confirm(`Delete item ${item.name}?`)) return

        const { error } = await supabase
            .from('items')
            .delete()
            .eq('id', item.id)

        if (error) {
            toast.error(error.message)
        } else {
            toast.success('Item deleted successfully')
            await fetchItems()
        }
    }

    const filteredItems = items.filter((item) =>
        `${item.code} ${item.name} ${item.item_type}`
            .toLowerCase()
            .includes(search.toLowerCase())
    )

    return (
        <div className="items-page">

            {/* Page Heading */}
            <div className="page-heading">
                <div>
                    <h1>Item Master</h1>
                    <p>Manage raw materials and finished goods</p>
                </div>

                <button
                    type="button"
                    className="primary-btn"
                    onClick={openAddForm}
                >
                    <Plus size={18} />
                    Add Item
                </button>
            </div>

            {/* Item Summary */}
            <div className="item-summary">
                <div className="item-summary-icon">
                    <Package size={23} />
                </div>

                <div>
                    <span>Total Items</span>
                    <h2>{items.length}</h2>
                </div>
            </div>

            {/* Items Table */}
            <div className="items-panel">
                <div className="items-toolbar">
                    <h3>All Items</h3>

                    <div className="items-search">
                        <Search size={17} />

                        <input
                            id="item-search"
                            name="search"
                            type="text"
                            placeholder="Search items..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-wrapper">
                    <table className="items-table">
                        <thead>
                            <tr>
                                <th>Item Code</th>
                                <th>Item Name</th>
                                <th>Item Type</th>
                                <th>UOM</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={6}>Loading items...</td>
                                </tr>
                            ) : filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="empty-items">
                                        No items found. Add your first item.
                                    </td>
                                </tr>
                            ) : (
                                filteredItems.map((item) => (
                                    <tr key={item.id}>
                                        <td>
                                            <strong>{item.code}</strong>
                                        </td>

                                        <td>
                                            <strong>{item.name}</strong>
                                            {item.description && (
                                                <small>{item.description}</small>
                                            )}
                                        </td>

                                        <td>{item.item_type}</td>
                                        <td>{item.uom}</td>

                                        <td>
                                            <span
                                                className={
                                                    item.is_active
                                                        ? 'active-status'
                                                        : 'inactive-status'
                                                }
                                            >
                                                {item.is_active
                                                    ? 'Active'
                                                    : 'Inactive'}
                                            </span>
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="action-btn"
                                                onClick={() => openEditForm(item)}
                                                aria-label="Edit item"
                                            >
                                                <Pencil size={16} />
                                            </button>

                                            <button
                                                type="button"
                                                className="action-btn delete-action"
                                                onClick={() => deleteItem(item)}
                                                aria-label="Delete item"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add / Edit Modal */}
            {showForm && (
                <div className="modal-overlay">
                    <div className="item-modal">

                        <div className="modal-heading">
                            <h2>
                                {editingId ? 'Edit Item' : 'Add New Item'}
                            </h2>

                            <button
                                type="button"
                                className="action-btn"
                                onClick={() => setShowForm(false)}
                                aria-label="Close form"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>

                            <label htmlFor="item-code">
                                Item Code *
                            </label>

                            <input
                                id="item-code"
                                name="code"
                                type="text"
                                required
                                value={form.code}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        code: e.target.value,
                                    })
                                }
                                placeholder="Example: RM-001"
                            />

                            <label htmlFor="item-name">
                                Item Name *
                            </label>

                            <input
                                id="item-name"
                                name="name"
                                type="text"
                                required
                                value={form.name}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        name: e.target.value,
                                    })
                                }
                                placeholder="Enter item name"
                            />

                            <label htmlFor="item-type">
                                Item Type *
                            </label>

                            <select
                                id="item-type"
                                name="item_type"
                                value={form.item_type}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        item_type: e.target.value,
                                    })
                                }
                            >
                                <option value="Raw Material">
                                    Raw Material
                                </option>

                                <option value="Finished Good">
                                    Finished Good
                                </option>
                            </select>

                            <label htmlFor="item-uom">
                                Unit of Measurement *
                            </label>

                            <select
                                id="item-uom"
                                name="uom"
                                value={form.uom}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        uom: e.target.value,
                                    })
                                }
                            >
                                <option value="Nos">Nos</option>
                                <option value="Kg">Kg</option>
                                <option value="Gram">Gram</option>
                                <option value="Meter">Meter</option>
                                <option value="Liter">Liter</option>
                                <option value="Box">Box</option>
                                <option value="Set">Set</option>
                            </select>

                            <label htmlFor="item-description">
                                Description
                            </label>

                            <textarea
                                id="item-description"
                                name="description"
                                value={form.description}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        description: e.target.value,
                                    })
                                }
                                placeholder="Optional description"
                            />

                            <label
                                className="active-checkbox"
                                htmlFor="item-active"
                            >
                                <input
                                    id="item-active"
                                    name="is_active"
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            is_active: e.target.checked,
                                        })
                                    }
                                />

                                Active
                            </label>

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="cancel-btn"
                                    onClick={() => setShowForm(false)}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="primary-btn"
                                >
                                    {editingId
                                        ? 'Update Item'
                                        : 'Save Item'}
                                </button>
                            </div>

                        </form>
                    </div>
                </div>
            )}

        </div>
    )
}

export default Items
