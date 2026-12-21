
import { useState } from 'react'
import { Toaster } from 'react-hot-toast'

import Sidebar from './components/Sidebar'
import Header from './components/Header'

import Dashboard from './pages/page'
import Items from './pages/Items'
import BOM from './pages/BOM'
import Subcontractors from './pages/Subcontractors'
import JobWork from './pages/JobWork'
import Dispatch from './pages/Dispatch'
import Returns from './pages/Returns'
import Stock from './pages/Stock'

import './App.css'

function App() {
  const [activePage, setActivePage] = useState('Dashboard')

  function renderPage() {
    switch (activePage) {
      case 'Item Master':
        return <Items />

      case 'Bill of Materials':
        return <BOM />

      case 'Subcontractors':
        return <Subcontractors />

      case 'Job Work':
        return <JobWork />

      case 'Dispatch':
        return <Dispatch />

      case 'Returns / Receipts':
        return <Returns />

      case 'Stock Management':
        return <Stock />

      default:
        return <Dashboard />
    }
  }

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <main className="main-content">
        <Header />

        <div className="page-content">
          {renderPage()}
        </div>
      </main>

      <Toaster position="top-right" />
    </div>
  )
}

export default App
