
import { useEffect, useState } from 'react'
import { Plus, Search, ClipboardList } from 'lucide-react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

interface Item {
    id: string
    code: string
    name: string
    item_type: string
    is_active: boolean
}

interface BOM {
    id: string
    output_item_id: string
    process_name: string
    version: number
    is_active: boolean
}

interface Subcontractor {
    id: string
    name: string
    is_active: boolean
}

interface Process {
    subcontractor_id: string
    process_name: string
}

interface JobWork {
    id: string
    job_number: string
    output_item_id: string
    quantity: number
    bom_id: string
    subcontractor_id: string
    status: string
    created_at: string
}

interface JobWorkData {
    items: Item[]
    boms: BOM[]
    subcontractors: Subcontractor[]
    jobs: JobWork[]
    processes: Process[]
}

function JobWork() {
    const [items, setItems] = useState<Item[]>([])
    const [boms, setBoms] = useState<BOM[]>([])
    const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([])
    const [processes, setProcesses] = useState<Process[]>([])
    const [jobs, setJobs] = useState<JobWork[]>([])

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [showForm, setShowForm] = useState(false)
    const [search, setSearch] = useState('')

    const [form, setForm] = useState({
        job_number: '',
        output_item_id: '',
        quantity: '1',
        bom_id: '',
        subcontractor_id: '',
    })

    async function loadData(): Promise<JobWorkData> {
        const [
            itemResult,
            bomResult,
            subResult,
            jobResult,
            processResult,
        ] = await Promise.all([
            supabase.from('items').select('*').eq('is_active', true),

            supabase.from('bom_headers').select('*').eq('is_active', true),

            supabase.from('subcontractors').select('*').eq('is_active', true),

            supabase.from('job_works').select('*').order('created_at', {
                ascending: false,
            }),

            supabase.from('subcontractor_processes').select(
                'subcontractor_id, process_name'
            ),
        ])

        const error =
            itemResult.error ||
            bomResult.error ||
            subResult.error ||
            jobResult.error ||
            processResult.error

        if (error) throw error

        return {
            items: itemResult.data || [],
            boms: bomResult.data || [],
            subcontractors: subResult.data || [],
            jobs: jobResult.data || [],
            processes: processResult.data || [],
        }
    }

    function updateData(data: JobWorkData) {
        setItems(data.items)
        setBoms(data.boms)
        setSubcontractors(data.subcontractors)
        setJobs(data.jobs)
        setProcesses(data.processes)
    }

    async function fetchData() {
        try {
            const data = await loadData()
            updateData(data)
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to load job work data'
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
            } catch (error: unknown) {
                if (!cancelled) {
                    toast.error(
                        error instanceof Error
                            ? error.message
                            : 'Unable to load job work data'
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

    const finishedGoods = items.filter(
        item => item.item_type === 'Finished Good'
    )

    const selectedBOM = boms.find(
        bom => bom.id === form.bom_id
    )

    const availableBOMs = boms.filter(
        bom => bom.output_item_id === form.output_item_id
    )

    const availableSubcontractors = subcontractors.filter(sub =>
        processes.some(
            process =>
                process.subcontractor_id === sub.id &&
                process.process_name === selectedBOM?.process_name
        )
    )

    function openForm() {
        setForm({
            job_number: `JW-${Date.now().toString().slice(-6)}`,
            output_item_id: '',
            quantity: '1',
            bom_id: '',
            subcontractor_id: '',
        })

        setShowForm(true)
    }

    function handleOutputChange(outputId: string) {
        setForm({
            ...form,
            output_item_id: outputId,
            bom_id: '',
            subcontractor_id: '',
        })
    }

    function handleBOMChange(bomId: string) {
        setForm({
            ...form,
            bom_id: bomId,
            subcontractor_id: '',
        })
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()

        if (
            !form.job_number.trim() ||
            !form.output_item_id ||
            !form.bom_id ||
            !form.subcontractor_id ||
            !Number.isFinite(Number(form.quantity)) ||
            Number(form.quantity) <= 0
        ) {
            toast.error('Please complete all required fields')
            return
        }

        setSaving(true)

        try {
            const { error } = await supabase.rpc('create_job_work', {
                p_job_number: form.job_number.trim(),
                p_output_item_id: form.output_item_id,
                p_quantity: Number(form.quantity),
                p_bom_id: form.bom_id,
                p_subcontractor_id: form.subcontractor_id,
            })

            if (error) throw error

            toast.success('Job Work created successfully')
            setShowForm(false)

            await fetchData()
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to create Job Work'
            )
        } finally {
            setSaving(false)
        }
    }

    const filteredJobs = jobs.filter(job =>
        job.job_number.toLowerCase().includes(search.toLowerCase())
    )

    function getItemName(id: string) {
        return items.find(item => item.id === id)?.name || 'Unknown item'
    }

    function getSubcontractorName(id: string) {
        return subcontractors.find(sub => sub.id === id)?.name || 'Unknown'
    }

    return (
        <div className="items-page">
            <div className="page-heading">
                <div>
                    <h1>Job Work Management</h1>
                    <p>Create and manage subcontract manufacturing orders</p>
                </div>

                <button
                    type="button"
                    className="primary-btn"
                    onClick={openForm}
                >
                    <Plus size={18} />
                    Create Job Work
                </button>
            </div>

            <div className="item-summary">
                <div className="item-summary-icon">
                    <ClipboardList size={23} />
                </div>

                <div>
                    <span>Total Job Works</span>
                    <h2>{jobs.length}</h2>
                </div>
            </div>

            <div className="items-panel">
                <div className="items-toolbar">
                    <h3>All Job Works</h3>

                    <div className="items-search">
                        <Search size={18} />

                        <input
                            id="job-search"
                            name="job_search"
                            placeholder="Search job number..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-wrapper">
                    <table className="items-table">
                        <thead>
                            <tr>
                                <th>Job Number</th>
                                <th>Finished Product</th>
                                <th>Quantity</th>
                                <th>Subcontractor</th>
                                <th>Status</th>
                                <th>Created</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={6}>Loading job works...</td>
                                </tr>
                            ) : filteredJobs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="empty-items">
                                        No job works found.
                                    </td>
                                </tr>
                            ) : (
                                filteredJobs.map(job => (
                                    <tr key={job.id}>
                                        <td>
                                            <strong>{job.job_number}</strong>
                                        </td>

                                        <td>
                                            {getItemName(job.output_item_id)}
                                        </td>

                                        <td>{job.quantity}</td>

                                        <td>
                                            {getSubcontractorName(job.subcontractor_id)}
                                        </td>

                                        <td>
                                            <span className="active-status">
                                                {job.status}
                                            </span>
                                        </td>

                                        <td>
                                            {new Date(
                                                job.created_at
                                            ).toLocaleDateString()}
                                        </td>
                                    </tr>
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
                            <h2>Create Job Work</h2>

                            <button
                                type="button"
                                className="action-btn"
                                onClick={() => setShowForm(false)}
                            >
                                X
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <label htmlFor="job-number">
                                Job Number *
                            </label>

                            <input
                                id="job-number"
                                name="job_number"
                                required
                                value={form.job_number}
                                onChange={e => setForm({
                                    ...form,
                                    job_number: e.target.value,
                                })}
                            />

                            <label htmlFor="job-output">
                                Finished Product *
                            </label>

                            <select
                                id="job-output"
                                name="output_item_id"
                                required
                                value={form.output_item_id}
                                onChange={e => handleOutputChange(e.target.value)}
                            >
                                <option value="">
                                    Select finished product
                                </option>

                                {finishedGoods.map(item => (
                                    <option key={item.id} value={item.id}>
                                        {item.code} - {item.name}
                                    </option>
                                ))}
                            </select>

                            <label htmlFor="job-quantity">
                                Planned Quantity *
                            </label>

                            <input
                                id="job-quantity"
                                name="quantity"
                                type="number"
                                min="1"
                                required
                                value={form.quantity}
                                onChange={e => setForm({
                                    ...form,
                                    quantity: e.target.value,
                                })}
                            />

                            <label htmlFor="job-bom">
                                Bill of Materials *
                            </label>

                            <select
                                id="job-bom"
                                name="bom_id"
                                required
                                value={form.bom_id}
                                onChange={e => handleBOMChange(e.target.value)}
                                disabled={!form.output_item_id}
                            >
                                <option value="">Select BOM</option>

                                {availableBOMs.map(bom => (
                                    <option key={bom.id} value={bom.id}>
                                        {bom.process_name} - Version {bom.version}
                                    </option>
                                ))}
                            </select>

                            <label htmlFor="job-subcontractor">
                                Subcontractor *
                            </label>

                            <select
                                id="job-subcontractor"
                                name="subcontractor_id"
                                required
                                value={form.subcontractor_id}
                                onChange={e => setForm({
                                    ...form,
                                    subcontractor_id: e.target.value,
                                })}
                                disabled={!form.bom_id}
                            >
                                <option value="">
                                    Select subcontractor
                                </option>

                                {availableSubcontractors.map(sub => (
                                    <option key={sub.id} value={sub.id}>
                                        {sub.name}
                                    </option>
                                ))}
                            </select>

                            {form.bom_id &&
                                availableSubcontractors.length === 0 && (
                                    <p>
                                        No active subcontractor supports this BOM process.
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
                                    {saving ? 'Creating...' : 'Create Job Work'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default JobWork
