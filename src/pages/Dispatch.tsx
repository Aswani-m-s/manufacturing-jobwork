
import { useEffect, useState } from 'react'
import { Plus, Search, Truck } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'

interface JobWork {
    id: string
    job_number: string
    status: string
    planned_quantity: number
}

interface JobInput {
    id: string
    input_item_id: string
    required_quantity: number
    items: {
        code: string
        name: string
        uom: string
    } | null
}

interface DispatchRecord {
    id: string
    challan_number: string
    created_at: string
}

function Dispatch() {
    const [jobWorks, setJobWorks] = useState<JobWork[]>([])
    const [inputs, setInputs] = useState<JobInput[]>([])
    const [dispatches, setDispatches] = useState<DispatchRecord[]>([])

    const [selectedJob, setSelectedJob] = useState('')
    const [challanNumber, setChallanNumber] = useState('')
    const [quantities, setQuantities] = useState<Record<string, string>>({})
    const [loading, setLoading] = useState(false)
    const [search, setSearch] = useState('')

    useEffect(() => {
        fetchData()
    }, [])

    async function fetchData() {
        setLoading(true)

        const [jobsResult, dispatchResult] = await Promise.all([
            supabase
                .from('job_works')
                .select('id, job_number, status, planned_quantity')
                .in('status', ['created', 'partially_dispatched'])
                .order('created_at', { ascending: false }),

            supabase
                .from('dispatches')
                .select('id, challan_number, created_at')
                .order('created_at', { ascending: false }),
        ])

        if (jobsResult.error) {
            toast.error(jobsResult.error.message)
        } else {
            setJobWorks(jobsResult.data || [])
        }

        if (dispatchResult.error) {
            toast.error(dispatchResult.error.message)
        } else {
            setDispatches(dispatchResult.data || [])
        }

        setLoading(false)
    }

    async function loadInputs(jobWorkId: string) {
        setSelectedJob(jobWorkId)
        setInputs([])
        setQuantities({})

        if (!jobWorkId) return

        const { data, error } = await supabase
            .from('job_work_inputs')
            .select(`
        id,
        input_item_id,
        required_quantity,
        items (
          code,
          name,
          uom
        )
      `)
            .eq('job_work_id', jobWorkId)

        if (error) {
            toast.error(error.message)
            return
        }

        const formattedInputs = (data || []) as unknown as JobInput[]

        setInputs(formattedInputs)

        const initialQuantities: Record<string, string> = {}

        formattedInputs.forEach((input) => {
            initialQuantities[input.id] = String(input.required_quantity)
        })

        setQuantities(initialQuantities)
    }

    async function createDispatch(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()

        if (!selectedJob) {
            toast.error('Please select a job work')
            return
        }

        if (!challanNumber.trim()) {
            toast.error('Please enter challan number')
            return
        }

        if (inputs.length === 0) {
            toast.error('No input materials found for this job')
            return
        }

        const dispatchItems = inputs.map((input) => ({
            item_id: input.input_item_id,
            quantity: Number(quantities[input.id] || 0),
        }))

        const invalidItem = dispatchItems.find(
            (item) => !Number.isFinite(item.quantity) || item.quantity <= 0
        )

        if (invalidItem) {
            toast.error('Enter a valid quantity for every material')
            return
        }

        setLoading(true)

        const { error } = await supabase.rpc('dispatch_job_work', {
            p_job_work_id: selectedJob,
            p_challan_number: challanNumber.trim(),
            p_items: dispatchItems,
        })

        setLoading(false)

        if (error) {
            toast.error(error.message)
            return
        }

        toast.success('Materials dispatched successfully')

        setSelectedJob('')
        setInputs([])
        setQuantities({})
        setChallanNumber('')

        await fetchData()
    }

    const filteredDispatches = dispatches.filter((dispatch) =>
        dispatch.challan_number.toLowerCase().includes(search.toLowerCase())
    )

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1>Dispatch Management</h1>
                    <p>Dispatch raw materials to subcontractors.</p>
                </div>
            </div>

            <div className="form-card">
                <h2>
                    <Truck size={20} /> Create Dispatch
                </h2>

                <form onSubmit={createDispatch}>
                    <div className="form-group">
                        <label>Job Work</label>

                        <select
                            value={selectedJob}
                            onChange={(e) => loadInputs(e.target.value)}
                            required
                        >
                            <option value="">Select Job Work</option>

                            {jobWorks.map((job) => (
                                <option key={job.id} value={job.id}>
                                    {job.job_number} - Planned Qty: {job.planned_quantity}
                                </option>
                            ))}
                        </select>

                        {jobWorks.length === 0 && (
                            <small>No jobs available for dispatch.</small>
                        )}
                    </div>

                    <div className="form-group">
                        <label>Challan Number</label>

                        <input
                            type="text"
                            value={challanNumber}
                            onChange={(e) => setChallanNumber(e.target.value)}
                            placeholder="Enter challan number"
                            required
                        />
                    </div>

                    {inputs.length > 0 && (
                        <div className="table-container">
                            <h3>Required Raw Materials</h3>

                            <table>
                                <thead>
                                    <tr>
                                        <th>Item Code</th>
                                        <th>Material Name</th>
                                        <th>Required Quantity</th>
                                        <th>Dispatch Quantity</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {inputs.map((input) => (
                                        <tr key={input.id}>
                                            <td>{input.items?.code || '-'}</td>
                                            <td>{input.items?.name || 'Unknown item'}</td>
                                            <td>
                                                {input.required_quantity} {input.items?.uom || ''}
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    value={quantities[input.id] || ''}
                                                    onChange={(e) =>
                                                        setQuantities((prev) => ({
                                                            ...prev,
                                                            [input.id]: e.target.value,
                                                        }))
                                                    }
                                                    required
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <button type="submit" disabled={loading}>
                        <Plus size={16} />
                        {loading ? 'Processing...' : 'Create Dispatch'}
                    </button>
                </form>
            </div>

            <div className="table-card">
                <div className="table-header">
                    <h2>Dispatch History</h2>

                    <div className="search-box">
                        <Search size={18} />
                        <input
                            type="text"
                            placeholder="Search challan number..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Challan Number</th>
                                <th>Dispatch Date</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredDispatches.map((dispatch) => (
                                <tr key={dispatch.id}>
                                    <td>{dispatch.challan_number}</td>
                                    <td>
                                        {new Date(dispatch.created_at).toLocaleDateString()}
                                    </td>
                                </tr>
                            ))}

                            {filteredDispatches.length === 0 && (
                                <tr>
                                    <td colSpan={2}>
                                        {loading ? 'Loading...' : 'No dispatch records found.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

export default Dispatch
