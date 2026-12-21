
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { RotateCcw, RefreshCw } from 'lucide-react'

interface JobWork {
    id: string
    job_number: string
    planned_quantity: number
    status: string
    items: {
        name: string
        code: string
        uom: string
    } | null
    subcontractors: {
        name: string
    } | null
}

interface Receipt {
    id: string
    receipt_number: string
    created_at: string
}

interface ReturnsData {
    jobs: JobWork[]
    receipts: Receipt[]
}

function Returns() {
    const [jobs, setJobs] = useState<JobWork[]>([])
    const [receipts, setReceipts] = useState<Receipt[]>([])
    const [selectedJob, setSelectedJob] = useState('')
    const [receiptNumber, setReceiptNumber] = useState('')
    const [accepted, setAccepted] = useState('0')
    const [rejected, setRejected] = useState('0')
    const [lost, setLost] = useState('0')
    const [loading, setLoading] = useState(false)

    async function loadData(): Promise<ReturnsData> {
        const { data: jobData, error: jobError } = await supabase
            .from('job_works')
            .select(`
                id,
                job_number,
                planned_quantity,
                status,
                items:output_item_id (name, code, uom),
                subcontractors:subcontractor_id (name)
            `)
            .in('status', ['dispatched', 'partially_returned'])
            .order('created_at', { ascending: false })

        if (jobError) throw jobError

        const { data: receiptData, error: receiptError } = await supabase
            .from('receipts')
            .select('id, receipt_number, created_at')
            .order('created_at', { ascending: false })
            .limit(20)

        if (receiptError) throw receiptError

        return {
            jobs: (jobData || []) as unknown as JobWork[],
            receipts: (receiptData || []) as Receipt[],
        }
    }

    function updateData(data: ReturnsData) {
        setJobs(data.jobs)
        setReceipts(data.receipts)
    }

    async function fetchData() {
        try {
            const data = await loadData()
            updateData(data)
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Unable to load receipt data'

            toast.error(message)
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
                            : 'Unable to load receipt data'

                    toast.error(message)
                }
            }
        }

        void loadInitialData()

        return () => {
            cancelled = true
        }
    }, [])

    async function submitReceipt(e: FormEvent<HTMLFormElement>) {
        e.preventDefault()

        if (!selectedJob || !receiptNumber.trim()) {
            toast.error('Select a job work and enter receipt number')
            return
        }

        const acceptedQty = Number(accepted)
        const rejectedQty = Number(rejected)
        const lostQty = Number(lost)

        if (
            [acceptedQty, rejectedQty, lostQty].some(
                quantity =>
                    !Number.isFinite(quantity) ||
                    quantity < 0 ||
                    !Number.isInteger(quantity)
            )
        ) {
            toast.error('Enter valid whole-number quantities')
            return
        }

        if (acceptedQty + rejectedQty + lostQty <= 0) {
            toast.error('Enter at least one returned quantity')
            return
        }

        setLoading(true)

        try {
            const { error } = await supabase.rpc('receive_job_work', {
                p_job_work_id: selectedJob,
                p_receipt_number: receiptNumber.trim(),
                p_accepted: acceptedQty,
                p_rejected: rejectedQty,
                p_lost: lostQty,
            })

            if (error) throw error

            toast.success('Receipt recorded successfully')

            setSelectedJob('')
            setAccepted('0')
            setRejected('0')
            setLost('0')
            setReceiptNumber(
                `GRN-${Date.now().toString().slice(-6)}`
            )

            await fetchData()
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Unable to record receipt'

            toast.error(message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="page-container">
            <div className="page-heading">
                <div>
                    <h1>Returns / Receipts</h1>
                    <p>
                        Record finished goods received from subcontractors.
                    </p>
                </div>

                <button
                    className="secondary-btn"
                    onClick={() => void fetchData()}
                    disabled={loading}
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            <div className="form-card">
                <h2>
                    <RotateCcw size={19} />
                    Record Receipt
                </h2>

                <form onSubmit={submitReceipt}>
                    <div className="form-grid">
                        <div className="form-group">
                            <label>Job Work</label>

                            <select
                                value={selectedJob}
                                onChange={e =>
                                    setSelectedJob(e.target.value)
                                }
                                required
                            >
                                <option value="">
                                    Select Job Work
                                </option>

                                {jobs.map(job => (
                                    <option
                                        key={job.id}
                                        value={job.id}
                                    >
                                        {job.job_number} - {
                                            job.items?.name ||
                                            'Finished Good'
                                        }
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Receipt Number</label>

                            <input
                                value={receiptNumber}
                                onChange={e =>
                                    setReceiptNumber(e.target.value)
                                }
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Accepted Quantity</label>

                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={accepted}
                                onChange={e =>
                                    setAccepted(e.target.value)
                                }
                            />
                        </div>

                        <div className="form-group">
                            <label>Rejected Quantity</label>

                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={rejected}
                                onChange={e =>
                                    setRejected(e.target.value)
                                }
                            />
                        </div>

                        <div className="form-group">
                            <label>Lost Quantity</label>

                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={lost}
                                onChange={e =>
                                    setLost(e.target.value)
                                }
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="primary-btn"
                        disabled={loading}
                    >
                        {loading
                            ? 'Saving...'
                            : 'Record Receipt'}
                    </button>
                </form>
            </div>

            <div className="table-card">
                <h2>Recent Receipts</h2>

                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>Receipt Number</th>
                                <th>Date</th>
                            </tr>
                        </thead>

                        <tbody>
                            {receipts.length === 0 ? (
                                <tr>
                                    <td colSpan={2}>
                                        No receipts found.
                                    </td>
                                </tr>
                            ) : (
                                receipts.map(receipt => (
                                    <tr key={receipt.id}>
                                        <td>
                                            {receipt.receipt_number}
                                        </td>
                                        <td>
                                            {new Date(
                                                receipt.created_at
                                            ).toLocaleDateString()}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

export default Returns
