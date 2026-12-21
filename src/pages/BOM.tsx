
import { useEffect, useState } from 'react'
import { Plus, Layers, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

interface Item {
    id: string
    code: string
    name: string
    item_type: string
}

interface BomInput {
    input_item_id: string
    quantity_per_unit: string
}

interface Bom {
    id: string
    output_item_id: string
    process_name: string
    version: number
    is_active: boolean
    created_at: string
}

interface BomTableRowProps {
    bom: Bom
    items: Item[]
    getItemName: (id: string) => string
    getItemCode: (id: string) => string
    onToggle: (bom: Bom) => void
}

function BOM() {
    const [items, setItems] = useState<Item[]>([])
    const [boms, setBoms] = useState<Bom[]>([])
    const [loading, setLoading] = useState(true)
    const [showForm, setShowForm] = useState(false)
    const [saving, setSaving] = useState(false)

    const [outputItem, setOutputItem] = useState('')
    const [processName, setProcessName] = useState('Fabrication')

    const [inputs, setInputs] = useState<BomInput[]>([
        { input_item_id: '', quantity_per_unit: '' },
    ])

    async function fetchData() {
        try {
            const { data: itemData, error: itemError } = await supabase
                .from('items')
                .select('id, code, name, item_type')
                .eq('is_active', true)

            if (itemError) throw itemError

            const { data: bomData, error: bomError } = await supabase
                .from('bom_headers')
                .select('*')
                .order('created_at', { ascending: false })

            if (bomError) throw bomError

            setItems(itemData || [])
            setBoms(bomData || [])
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to load BOM data'
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        async function loadBOMData() {
            await fetchData()
        }

        void loadBOMData()
    }, [])

    const finishedGoods = items.filter(
        item => item.item_type === 'Finished Good'
    )

    const rawMaterials = items.filter(
        item => item.item_type === 'Raw Material'
    )

    function addInput() {
        setInputs(prev => [
            ...prev,
            { input_item_id: '', quantity_per_unit: '' },
        ])
    }

    function removeInput(index: number) {
        if (inputs.length === 1) {
            toast.error('At least one raw material is required')
            return
        }

        setInputs(prev => prev.filter((_, i) => i !== index))
    }

    function updateInput(
        index: number,
        field: keyof BomInput,
        value: string
    ) {
        setInputs(prev =>
            prev.map((input, i) =>
                i === index ? { ...input, [field]: value } : input
            )
        )
    }

    function resetForm() {
        setOutputItem('')
        setProcessName('Fabrication')
        setInputs([
            { input_item_id: '', quantity_per_unit: '' },
        ])
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()

        if (!outputItem || !processName.trim()) {
            toast.error('Please fill all required fields')
            return
        }

        if (
            inputs.some(input =>
                !input.input_item_id ||
                !input.quantity_per_unit ||
                !Number.isFinite(Number(input.quantity_per_unit)) ||
                Number(input.quantity_per_unit) <= 0
            )
        ) {
            toast.error('Select raw materials and enter valid quantities')
            return
        }

        const selectedIds = inputs.map(input => input.input_item_id)

        if (new Set(selectedIds).size !== selectedIds.length) {
            toast.error('A raw material cannot be added twice')
            return
        }

        if (inputs.some(input => input.input_item_id === outputItem)) {
            toast.error('Finished product cannot be its own raw material')
            return
        }

        setSaving(true)

        try {
            const { data: existingBoms, error: versionError } = await supabase
                .from('bom_headers')
                .select('version')
                .eq('output_item_id', outputItem)
                .order('version', { ascending: false })
                .limit(1)

            if (versionError) throw versionError

            const nextVersion =
                existingBoms && existingBoms.length > 0
                    ? existingBoms[0].version + 1
                    : 1

            const { data: newBom, error: bomError } = await supabase
                .from('bom_headers')
                .insert({
                    output_item_id: outputItem,
                    process_name: processName.trim(),
                    version: nextVersion,
                    is_active: true,
                })
                .select('id')
                .single()

            if (bomError) throw bomError

            const inputPayload = inputs.map(input => ({
                bom_id: newBom.id,
                input_item_id: input.input_item_id,
                quantity_per_unit: Number(input.quantity_per_unit),
            }))

            const { error: inputError } = await supabase
                .from('bom_inputs')
                .insert(inputPayload)

            if (inputError) {
                await supabase
                    .from('bom_headers')
                    .delete()
                    .eq('id', newBom.id)

                throw inputError
            }

            toast.success('BOM created successfully')

            setShowForm(false)
            resetForm()
            await fetchData()
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to create BOM'
            )
        } finally {
            setSaving(false)
        }
    }

    async function toggleBom(bom: Bom) {
        const { error } = await supabase
            .from('bom_headers')
            .update({ is_active: !bom.is_active })
            .eq('id', bom.id)

        if (error) {
            toast.error(error.message)
        } else {
            toast.success('BOM status updated')
            await fetchData()
        }
    }

    function getItemName(id: string) {
        return items.find(item => item.id === id)?.name || 'Unknown item'
    }

    function getItemCode(id: string) {
        return items.find(item => item.id === id)?.code || ''
    }

    return (
        <div className="items-page">
            <div className="page-heading">
                <div>
                    <h1>Bill of Materials</h1>
                    <p>Define raw materials required for finished products</p>
                </div>

                <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                        resetForm()
                        setShowForm(true)
                    }}
                >
                    <Plus size={18} />
                    Create BOM
                </button>
            </div>

            <div className="item-summary">
                <div className="item-summary-icon">
                    <Layers size={23} />
                </div>

                <div>
                    <span>Total BOMs</span>
                    <h2>{boms.length}</h2>
                </div>
            </div>

            <div className="items-panel">
                <div className="items-toolbar">
                    <h3>All Bills of Materials</h3>
                </div>

                <div className="table-wrapper">
                    <table className="items-table">
                        <thead>
                            <tr>
                                <th>Finished Product</th>
                                <th>Process</th>
                                <th>Version</th>
                                <th>Raw Materials</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={6}>Loading BOMs...</td>
                                </tr>
                            ) : boms.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="empty-items">
                                        No BOMs found. Create your first BOM.
                                    </td>
                                </tr>
                            ) : (
                                boms.map(bom => (
                                    <BomTableRow
                                        key={bom.id}
                                        bom={bom}
                                        items={items}
                                        getItemName={getItemName}
                                        getItemCode={getItemCode}
                                        onToggle={toggleBom}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showForm && (
                <div className="modal-overlay">
                    <div className="item-modal">
                        <div className="modal-heading">
                            <h2>Create New BOM</h2>

                            <button
                                type="button"
                                className="action-btn"
                                onClick={() => setShowForm(false)}
                            >
                                X
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <label htmlFor="bom-output">
                                Finished Product *
                            </label>

                            <select
                                id="bom-output"
                                name="output_item_id"
                                required
                                value={outputItem}
                                onChange={e => setOutputItem(e.target.value)}
                            >
                                <option value="">Select finished product</option>

                                {finishedGoods.map(item => (
                                    <option key={item.id} value={item.id}>
                                        {item.code} - {item.name}
                                    </option>
                                ))}
                            </select>

                            <label htmlFor="bom-process">
                                Manufacturing Process *
                            </label>

                            <input
                                id="bom-process"
                                name="process_name"
                                required
                                value={processName}
                                onChange={e => setProcessName(e.target.value)}
                                placeholder="Example: Fabrication"
                            />

                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginTop: '20px',
                                marginBottom: '12px',
                            }}>
                                <strong>Required Raw Materials</strong>

                                <button
                                    type="button"
                                    className="primary-btn"
                                    onClick={addInput}
                                >
                                    <Plus size={16} />
                                    Add Material
                                </button>
                            </div>

                            {inputs.map((input, index) => (
                                <div
                                    key={index}
                                    style={{
                                        display: 'flex',
                                        gap: '10px',
                                        alignItems: 'end',
                                        marginBottom: '14px',
                                    }}
                                >
                                    <div style={{ flex: 2 }}>
                                        <label htmlFor={`bom-material-${index}`}>
                                            Raw Material
                                        </label>

                                        <select
                                            id={`bom-material-${index}`}
                                            name={`input_item_${index}`}
                                            required
                                            value={input.input_item_id}
                                            onChange={e =>
                                                updateInput(
                                                    index,
                                                    'input_item_id',
                                                    e.target.value
                                                )
                                            }
                                        >
                                            <option value="">Select material</option>

                                            {rawMaterials.map(item => (
                                                <option
                                                    key={item.id}
                                                    value={item.id}
                                                >
                                                    {item.code} - {item.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div style={{ flex: 1 }}>
                                        <label htmlFor={`bom-quantity-${index}`}>
                                            Qty / Unit
                                        </label>

                                        <input
                                            id={`bom-quantity-${index}`}
                                            name={`quantity_${index}`}
                                            type="number"
                                            min="0.0001"
                                            step="0.0001"
                                            required
                                            value={input.quantity_per_unit}
                                            onChange={e =>
                                                updateInput(
                                                    index,
                                                    'quantity_per_unit',
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Quantity"
                                        />
                                    </div>

                                    <button
                                        type="button"
                                        className="action-btn delete-action"
                                        onClick={() => removeInput(index)}
                                        aria-label="Remove material"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            ))}

                            {rawMaterials.length === 0 && (
                                <p>
                                    No active raw materials available. Add raw
                                    materials in Item Master first.
                                </p>
                            )}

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
                                    disabled={saving}
                                >
                                    {saving ? 'Saving...' : 'Save BOM'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

function BomTableRow({
    bom,
    getItemName,
    getItemCode,
    onToggle,
}: BomTableRowProps) {
    const [materials, setMaterials] = useState<
        { input_item_id: string; quantity_per_unit: number }[]
    >([])

    const [loadingMaterials, setLoadingMaterials] = useState(true)

    useEffect(() => {
        async function fetchInputs() {
            const { data, error } = await supabase
                .from('bom_inputs')
                .select('input_item_id, quantity_per_unit')
                .eq('bom_id', bom.id)

            if (error) {
                toast.error(error.message)
            } else {
                setMaterials(data || [])
            }

            setLoadingMaterials(false)
        }

        void fetchInputs()
    }, [bom.id])

    return (
        <tr>
            <td>
                <strong>{getItemCode(bom.output_item_id)}</strong>
                <small>{getItemName(bom.output_item_id)}</small>
            </td>

            <td>{bom.process_name}</td>

            <td>V{bom.version}</td>

            <td>
                {loadingMaterials ? (
                    'Loading...'
                ) : materials.length === 0 ? (
                    'No materials'
                ) : (
                    materials.map(material => (
                        <div key={material.input_item_id}>
                            {getItemName(material.input_item_id)}
                            {' - '}
                            {material.quantity_per_unit}
                        </div>
                    ))
                )}
            </td>

            <td>
                <span className={
                    bom.is_active ? 'active-status' : 'inactive-status'
                }>
                    {bom.is_active ? 'Active' : 'Inactive'}
                </span>
            </td>

            <td>
                <button
                    type="button"
                    className="action-btn"
                    onClick={() => onToggle(bom)}
                >
                    {bom.is_active ? 'Deactivate' : 'Activate'}
                </button>
            </td>
        </tr>
    )
}

export default BOM
