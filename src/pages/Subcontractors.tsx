
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
    Plus, Users, Pencil, Trash2, Search, X
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

interface Subcontractor {
    id: string
    name: string
    contact_person: string | null
    phone: string | null
    email: string | null
    address: string | null
    is_active: boolean
    created_at: string
}

interface Process {
    id: string
    subcontractor_id: string
    process_name: string
}

interface FormData {
    name: string
    contact_person: string
    phone: string
    email: string
    address: string
    is_active: boolean
}

interface SubcontractorData {
    subcontractors: Subcontractor[]
    processes: Process[]
}

const emptyForm: FormData = {
    name: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    is_active: true,
}

const availableProcesses = [
    'Fabrication',
    'Welding',
    'Painting',
    'Polishing',
    'Assembly',
]

function Subcontractors() {
    const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([])
    const [processes, setProcesses] = useState<Process[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [search, setSearch] = useState('')
    const [form, setForm] = useState<FormData>(emptyForm)

    const [selectedProcesses, setSelectedProcesses] = useState<string[]>([])
    const [processSubcontractor, setProcessSubcontractor] =
        useState<Subcontractor | null>(null)

    async function loadData(): Promise<SubcontractorData> {
        const [subResult, processResult] = await Promise.all([
            supabase
                .from('subcontractors')
                .select('*')
                .order('created_at', { ascending: false }),

            supabase
                .from('subcontractor_processes')
                .select('*'),
        ])

        if (subResult.error) throw subResult.error
        if (processResult.error) throw processResult.error

        return {
            subcontractors: (subResult.data || []) as Subcontractor[],
            processes: (processResult.data || []) as Process[],
        }
    }

    function updateData(data: SubcontractorData) {
        setSubcontractors(data.subcontractors)
        setProcesses(data.processes)
    }

    async function fetchSubcontractors() {
        setLoading(true)

        try {
            const data = await loadData()
            updateData(data)
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to load subcontractors'
            )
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
                    toast.error(
                        error instanceof Error
                            ? error.message
                            : 'Unable to load subcontractors'
                    )
                }
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }

        void loadInitialData()

        return () => {
            cancelled = true
        }
    }, [])

    function openAddForm() {
        setEditingId(null)
        setForm(emptyForm)
        setShowForm(true)
    }

    function openEditForm(item: Subcontractor) {
        setEditingId(item.id)

        setForm({
            name: item.name,
            contact_person: item.contact_person || '',
            phone: item.phone || '',
            email: item.email || '',
            address: item.address || '',
            is_active: item.is_active,
        })

        setShowForm(true)
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault()

        if (!form.name.trim()) {
            toast.error('Subcontractor name is required')
            return
        }

        setSaving(true)

        const payload = {
            name: form.name.trim(),
            contact_person: form.contact_person.trim() || null,
            phone: form.phone.trim() || null,
            email: form.email.trim() || null,
            address: form.address.trim() || null,
            is_active: form.is_active,
        }

        try {
            if (editingId) {
                const { error } = await supabase
                    .from('subcontractors')
                    .update(payload)
                    .eq('id', editingId)

                if (error) throw error
                toast.success('Subcontractor updated successfully')
            } else {
                const { error } = await supabase
                    .from('subcontractors')
                    .insert(payload)

                if (error) throw error
                toast.success('Subcontractor added successfully')
            }

            setShowForm(false)
            setForm(emptyForm)
            setEditingId(null)

            await fetchSubcontractors()
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to save subcontractor'
            )
        } finally {
            setSaving(false)
        }
    }

    async function deleteSubcontractor(item: Subcontractor) {
        if (!window.confirm(`Delete ${item.name}?`)) return

        const { error } = await supabase
            .from('subcontractors')
            .delete()
            .eq('id', item.id)

        if (error) {
            toast.error(error.message)
        } else {
            toast.success('Subcontractor deleted')
            await fetchSubcontractors()
        }
    }

    async function toggleStatus(item: Subcontractor) {
        const { error } = await supabase
            .from('subcontractors')
            .update({ is_active: !item.is_active })
            .eq('id', item.id)

        if (error) {
            toast.error(error.message)
        } else {
            toast.success('Status updated')
            await fetchSubcontractors()
        }
    }

    function openProcessForm(item: Subcontractor) {
        const current = processes
            .filter(p => p.subcontractor_id === item.id)
            .map(p => p.process_name)

        setSelectedProcesses(current)
        setProcessSubcontractor(item)
    }

    function toggleProcess(process: string) {
        setSelectedProcesses(current =>
            current.includes(process)
                ? current.filter(p => p !== process)
                : [...current, process]
        )
    }

    async function saveProcesses() {
        if (!processSubcontractor) return

        setSaving(true)

        try {
            const { error: deleteError } = await supabase
                .from('subcontractor_processes')
                .delete()
                .eq('subcontractor_id', processSubcontractor.id)

            if (deleteError) throw deleteError

            if (selectedProcesses.length > 0) {
                const rows = selectedProcesses.map(process => ({
                    subcontractor_id: processSubcontractor.id,
                    process_name: process,
                }))

                const { error: insertError } = await supabase
                    .from('subcontractor_processes')
                    .insert(rows)

                if (insertError) throw insertError
            }

            toast.success('Processes updated successfully')
            setProcessSubcontractor(null)
            await fetchSubcontractors()
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to update processes'
            )
        } finally {
            setSaving(false)
        }
    }

    const filtered = subcontractors.filter(item =>
        [
            item.name,
            item.contact_person || '',
            item.phone || '',
            item.email || '',
        ].some(value =>
            value.toLowerCase().includes(search.toLowerCase())
        )
    )

    return (
        <div className="items-page">

            <div className="page-heading">
                <div>
                    <h1>Subcontractors</h1>
                    <p>Manage manufacturing subcontractors and processes</p>
                </div>

                <button
                    type="button"
                    className="primary-btn"
                    onClick={openAddForm}
                >
                    <Plus size={18} />
                    Add Subcontractor
                </button>
            </div>

            <div className="item-summary">
                <div className="item-summary-icon">
                    <Users size={23} />
                </div>

                <div>
                    <span>Total Subcontractors</span>
                    <h2>{subcontractors.length}</h2>
                </div>
            </div>

            <div className="items-panel">

                <div className="items-toolbar">
                    <h3>All Subcontractors</h3>

                    <div className="items-search">
                        <Search size={18} />
                        <input
                            id="subcontractor-search"
                            name="subcontractor_search"
                            type="text"
                            placeholder="Search subcontractors..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-wrapper">
                    <table className="items-table">
                        <thead>
                            <tr>
                                <th>Company Name</th>
                                <th>Contact Person</th>
                                <th>Phone</th>
                                <th>Email</th>
                                <th>Address</th>
                                <th>Supported Processes</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={8}>Loading subcontractors...</td>
                                </tr>
                            ) : filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="empty-items">
                                        No subcontractors found.
                                    </td>
                                </tr>
                            ) : (
                                filtered.map(item => {
                                    const itemProcesses = processes.filter(
                                        p => p.subcontractor_id === item.id
                                    )

                                    return (
                                        <tr key={item.id}>
                                            <td><strong>{item.name}</strong></td>
                                            <td>{item.contact_person || '-'}</td>
                                            <td>{item.phone || '-'}</td>
                                            <td>{item.email || '-'}</td>
                                            <td>{item.address || '-'}</td>

                                            <td>
                                                {itemProcesses.length > 0
                                                    ? itemProcesses.map(p => p.process_name).join(', ')
                                                    : 'Not assigned'}
                                                <br />
                                                <button
                                                    type="button"
                                                    className="action-btn"
                                                    onClick={() => openProcessForm(item)}
                                                >
                                                    Manage Processes
                                                </button>
                                            </td>

                                            <td>
                                                <span className={
                                                    item.is_active
                                                        ? 'active-status'
                                                        : 'inactive-status'
                                                }>
                                                    {item.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="action-btn"
                                                    onClick={() => openEditForm(item)}
                                                    aria-label="Edit subcontractor"
                                                >
                                                    <Pencil size={16} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="action-btn"
                                                    onClick={() => toggleStatus(item)}
                                                >
                                                    {item.is_active ? 'Deactivate' : 'Activate'}
                                                </button>

                                                <button
                                                    type="button"
                                                    className="action-btn delete-action"
                                                    onClick={() => deleteSubcontractor(item)}
                                                    aria-label="Delete subcontractor"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showForm && (
                <div className="modal-overlay">
                    <div className="item-modal">

                        <div className="modal-heading">
                            <h2>
                                {editingId ? 'Edit Subcontractor' : 'Add Subcontractor'}
                            </h2>

                            <button
                                type="button"
                                className="action-btn"
                                onClick={() => setShowForm(false)}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <label htmlFor="sub-name">Company Name *</label>
                            <input
                                id="sub-name"
                                name="name"
                                required
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                            />

                            <label htmlFor="sub-contact">Contact Person</label>
                            <input
                                id="sub-contact"
                                name="contact_person"
                                value={form.contact_person}
                                onChange={e => setForm({ ...form, contact_person: e.target.value })}
                            />

                            <label htmlFor="sub-phone">Phone</label>
                            <input
                                id="sub-phone"
                                name="phone"
                                value={form.phone}
                                onChange={e => setForm({ ...form, phone: e.target.value })}
                            />

                            <label htmlFor="sub-email">Email</label>
                            <input
                                id="sub-email"
                                name="email"
                                type="email"
                                value={form.email}
                                onChange={e => setForm({ ...form, email: e.target.value })}
                            />

                            <label htmlFor="sub-address">Address</label>
                            <textarea
                                id="sub-address"
                                name="address"
                                rows={3}
                                value={form.address}
                                onChange={e => setForm({ ...form, address: e.target.value })}
                            />

                            <label>
                                <input
                                    id="sub-active"
                                    name="is_active"
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={e => setForm({
                                        ...form,
                                        is_active: e.target.checked,
                                    })}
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
                                    disabled={saving}
                                >
                                    {saving ? 'Saving...' : 'Save Subcontractor'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {processSubcontractor && (
                <div className="modal-overlay">
                    <div className="item-modal">

                        <div className="modal-heading">
                            <h2>Manage Processes</h2>

                            <button
                                type="button"
                                className="action-btn"
                                onClick={() => setProcessSubcontractor(null)}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <p>
                            Select processes supported by{' '}
                            <strong>{processSubcontractor.name}</strong>
                        </p>

                        <div className="process-options">
                            {availableProcesses.map(process => (
                                <label key={process}>
                                    <input
                                        type="checkbox"
                                        checked={selectedProcesses.includes(process)}
                                        onChange={() => toggleProcess(process)}
                                    />
                                    {process}
                                </label>
                            ))}
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="cancel-btn"
                                onClick={() => setProcessSubcontractor(null)}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="primary-btn"
                                disabled={saving}
                                onClick={saveProcesses}
                            >
                                {saving ? 'Saving...' : 'Save Processes'}
                            </button>
                        </div>

                    </div>
                </div>
            )}

        </div>
    )
}

export default Subcontractors
