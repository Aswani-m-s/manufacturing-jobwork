# Manufacturing Job Work & Inventory Management System

A web-based manufacturing inventory management system built with React, TypeScript, and Supabase. It helps manage items, Bills of Materials (BOM), subcontractors, job work, material dispatches, receipts, and stock movements.

## 1. Project Overview

This application manages the job-work process in a manufacturing business, where raw materials are sent to subcontractors for processing and finished goods are received back.

The system maintains stock records at factory and subcontractor locations and records inventory transactions through a stock movement ledger.

## 2. Technology Stack

**Frontend**
- React
- TypeScript
- Vite
- CSS
- Lucide React
- React Hot Toast

**Backend and Database**
- Supabase
- PostgreSQL
- Supabase JavaScript Client
- PostgreSQL Functions and Triggers

## 3. Main Modules

### Dashboard
Provides an overview of the manufacturing and inventory operations.

### Item Master
- Create and manage items.
- Maintain item codes, names, types, and units of measurement.
- Distinguish raw materials and finished goods.

### Bill of Materials (BOM)
- Define finished products and their required input materials.
- Specify quantities required per finished unit.
- Associate BOMs with manufacturing processes.

### Subcontractor Management
- Add and manage subcontractors.
- Assign supported processes such as fabrication, welding, painting, polishing, and assembly.

### Job Work
- Create job-work orders.
- Select the finished product, BOM, subcontractor, and planned quantity.
- Store the required material quantities as job-work input snapshots.

### Dispatch
- Record material dispatches to subcontractors.
- Generate challan references.
- Reduce factory stock and increase subcontractor-held stock.

### Returns / Receipts
- Record finished goods received from subcontractors.
- Track accepted, rejected, and lost quantities.
- Add accepted finished goods to factory stock.

### Stock Management
- View stock available at the factory.
- View stock held by subcontractors.
- Review stock movement history.

## 4. Job Work Workflow

1. Create raw material and finished goods in Item Master.
2. Define the Bill of Materials for a finished product.
3. Register a subcontractor and assign its supported process.
4. Create a job-work order.
5. Dispatch required materials to the subcontractor.
6. Record returned finished goods as accepted, rejected, or lost.
7. Review current stock and stock movement history.

## 5. Database Design

The application uses PostgreSQL through Supabase.

Main database tables include:

| Table | Purpose |
|---|---|
| items | Item master records |
| bom_headers | BOM definitions |
| bom_inputs | BOM input materials |
| subcontractors | Subcontractor details |
| subcontractor_processes | Supported processes |
| job_works | Job-work orders |
| job_work_inputs | Job-work material snapshots |
| dispatches | Dispatch headers |
| dispatch_items | Dispatched materials |
| receipts | Receipt headers |
| receipt_items | Accepted, rejected, and lost quantities |
| receipt_input_consumption | Input consumption records |
| stock_movements | Inventory transaction ledger |

Database functions handle important operations such as job-work creation, dispatch, and receipt processing.

## 6. Business Rules

- Job-work quantities must be positive.
- A subcontractor must support the process specified by the selected BOM.
- Job-work input quantities are saved as snapshots.
- Dispatch quantities cannot exceed the required material quantities.
- Factory stock must be sufficient before dispatch.
- Return quantities cannot be negative.
- Total returned, rejected, and lost quantities cannot exceed the planned output.
- Only accepted finished goods increase factory stock.
- Stock movements and transaction records are protected against direct modification through database rules.

## 7. CRUD Permissions Matrix

| Module | Create | Read | Update | Delete |
|---|---|---|---|---|
| Item Master | Yes | Yes | Yes | Subject to database restrictions |
| BOM | Yes | Yes | Limited | Subject to database restrictions |
| Subcontractors | Yes | Yes | Yes | Subject to database restrictions |
| Job Work | Yes | Yes | Limited | Restricted by database rules |
| Dispatch | Yes | Yes | No | No |
| Receipts | Yes | Yes | No | No |
| Stock Ledger | No | Yes | No | No |

Transaction records are designed to preserve an audit history rather than allow ordinary editing or deletion.

## 8. Installation and Setup

### Prerequisites
- Node.js
- npm
- Supabase account

### Clone the repository

```bash
git clone https://github.com/Aswani-m-s/manufacturing-jobwork.git
cd manufacturing-jobwork
```

### Install dependencies

```bash
npm install
```

### Configure environment variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_key
```

Use your own Supabase project URL and publishable key.

### Start the development server

```bash
npm run dev
```

Open the local URL displayed in the terminal.

## 9. Security

- Environment variables are excluded from Git.
- Database access is controlled using Supabase Row Level Security policies.
- Important business operations are handled through PostgreSQL functions.
- Transaction history is protected using database triggers.
- The current assessment version does not include user authentication. Supabase Auth and user-specific RLS policies are recommended before production deployment.

## 10. Assumptions and Current Limitations

- The current version is designed as an assessment project and does not include a complete user-role and permission system.
- Stock adjustments and transaction reversal workflows require additional implementation.
- Input material consumption and subcontractor-held stock reconciliation need further validation.
- Quantity precision should respect each item's unit of measurement.
- Automated business-rule testing and additional database validation should be completed before production use.

## 11. Future Improvements

- Supabase authentication and role-based access control.
- Complete stock reconciliation and material consumption tracking.
- Stock adjustment and transaction reversal workflows.
- Advanced reports and analytics.
- Automated database and frontend tests.
- Improved audit logging and production security.

## 12. Author

**Aswani M S**

Manufacturing Job Work & Inventory Management System

Built with React, TypeScript, and Supabase.