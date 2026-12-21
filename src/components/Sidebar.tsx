
import {
    LayoutDashboard,
    Package,
    Layers,
    Users,
    ClipboardList,
    Truck,
    PackageCheck,
    Warehouse,
    Factory,
} from 'lucide-react'

interface SidebarProps {
    activePage: string
    onNavigate: (page: string) => void
}

const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Item Master', icon: Package },
    { name: 'Bill of Materials', icon: Layers },
    { name: 'Subcontractors', icon: Users },
    { name: 'Job Work', icon: ClipboardList },
    { name: 'Dispatch', icon: Truck },
    { name: 'Returns / Receipts', icon: PackageCheck },
    { name: 'Stock Management', icon: Warehouse },
]

function Sidebar({ activePage, onNavigate }: SidebarProps) {
    return (
        <aside className="sidebar">
            <div className="brand">
                <div className="brand-icon"><Factory size={24} /></div>
                <div>
                    <h2>ManuFlow</h2>
                    <span>JOB WORK SYSTEM</span>
                </div>
            </div>

            <p className="menu-label">MAIN MENU</p>

            <nav>
                {menuItems.map((item) => {
                    const Icon = item.icon
                    return (
                        <button
                            key={item.name}
                            className={`nav-item ${activePage === item.name ? 'active' : ''}`}
                            type="button"
                            onClick={() => onNavigate(item.name)}
                        >
                            <Icon size={19} />
                            <span>{item.name}</span>
                        </button>
                    )
                })}
            </nav>

            <div className="sidebar-footer">
                <span className="status-dot"></span>
                System Online
            </div>
        </aside>
    )
}

export default Sidebar
