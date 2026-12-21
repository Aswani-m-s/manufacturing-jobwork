
import { Bell, Search, UserCircle } from 'lucide-react'

function Header() {
    return (
        <header className="top-header">
            <div>
                <h2>Manufacturing Overview</h2>
                <p>Manage your job work and inventory operations</p>
            </div>

            <div className="header-actions">
                <div className="search-box">
                    <Search size={18} />
                    <input type="text" placeholder="Search anything..." />
                </div>

                <button className="icon-button" type="button" aria-label="Notifications">
                    <Bell size={20} />
                </button>

                <div className="profile">
                    <UserCircle size={32} />
                    <div>
                        <strong>Admin</strong>
                        <span>Administrator</span>
                    </div>
                </div>
            </div>
        </header>
    )
}

export default Header

