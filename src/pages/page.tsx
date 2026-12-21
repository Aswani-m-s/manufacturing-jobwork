
import {
    Package,
    ClipboardList,
    Truck,
    Warehouse,
    ArrowUpRight,
    ArrowDownRight,
    Activity,
} from 'lucide-react'

const stats = [
    {
        title: 'Total Items',
        value: '0',
        description: 'Items registered',
        icon: Package,
        color: 'blue',
    },
    {
        title: 'Active Job Works',
        value: '0',
        description: 'Currently in progress',
        icon: ClipboardList,
        color: 'purple',
    },
    {
        title: 'Pending Dispatches',
        value: '0',
        description: 'Awaiting dispatch',
        icon: Truck,
        color: 'orange',
    },
    {
        title: 'Stock Items',
        value: '0',
        description: 'Available in factory',
        icon: Warehouse,
        color: 'green',
    },
]

function Dashboard() {
    return (
        <div className="dashboard">
            <div className="welcome-section">
                <div>
                    <h1>Welcome back, Admin 👋</h1>
                    <p>Here's what's happening with your manufacturing operations.</p>
                </div>
                <span className="today-label">MANUFACTURING OVERVIEW</span>
            </div>

            <div className="stats-grid">
                {stats.map((stat) => {
                    const Icon = stat.icon

                    return (
                        <div className="stat-card" key={stat.title}>
                            <div className={`stat-icon ${stat.color}`}>
                                <Icon size={23} />
                            </div>
                            <p>{stat.title}</p>
                            <h2>{stat.value}</h2>
                            <span>{stat.description}</span>
                        </div>
                    )
                })}
            </div>

            <div className="dashboard-grid">
                <section className="panel">
                    <div className="panel-heading">
                        <div>
                            <h3>Job Work Overview</h3>
                            <p>Track your job work operations</p>
                        </div>
                        <Activity size={21} />
                    </div>

                    <div className="empty-state">
                        <ClipboardList size={36} />
                        <h4>No job work records yet</h4>
                        <p>Create your first job work to see activity here.</p>
                    </div>
                </section>

                <section className="panel">
                    <div className="panel-heading">
                        <div>
                            <h3>Stock Summary</h3>
                            <p>Factory inventory status</p>
                        </div>
                        <Warehouse size={21} />
                    </div>

                    <div className="stock-summary">
                        <div className="stock-row">
                            <span><ArrowUpRight size={17} /> Stock received</span>
                            <strong>—</strong>
                        </div>
                        <div className="stock-row">
                            <span><ArrowDownRight size={17} /> Stock dispatched</span>
                            <strong>—</strong>
                        </div>
                        <div className="stock-row">
                            <span><Package size={17} /> Available stock</span>
                            <strong>—</strong>
                        </div>
                    </div>
                    <p className="stock-note">Stock figures will appear after transactions are recorded.</p>
                </section>
            </div>
        </div>
    )
}

export default Dashboard
