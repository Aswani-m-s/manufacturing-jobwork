# Manufacturing Job Work & Inventory Management System

A web-based manufacturing inventory management system built with React, TypeScript, and Supabase. It manages items, Bills of Materials (BOM), subcontractors, job work, material dispatches, receipts, and stock movements.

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

**Testing**
- Vitest
- ESLint
- TypeScript compiler

## 3. Main Modules

### Dashboard
Provides an overview of manufacturing and inventory operations.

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
- Store required material quantities as job-work input snapshots.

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

The `stock_summary` view provides stock information by location.

Important database functions include:
- `create_job_work` – validates and creates job-work orders with input snapshots.
- `dispatch_job_work` – validates and records material dispatches.
- `receive_job_work` – validates and records finished-goods receipts.

Database triggers protect transaction records and enforce selected data restrictions.

## 6. Business Rules

- Job-work quantities must be positive.
- A subcontractor must support the process specified by the selected BOM.
- Job-work input quantities are saved as snapshots.
- Dispatch quantities cannot exceed the required material quantities.
- Factory stock must be sufficient before dispatch.
- Return quantities cannot be negative.
- Total returned, rejected, and lost quantities cannot exceed the planned output.
- Only accepted finished goods increase factory stock.
- Dispatch and receipt transaction records are protected against direct modification.
- Stock movement records are protected against direct modification.
- Item type and unit of measurement cannot be changed after stock movements exist.

## 7. CRUD Permissions Matrix

| Module | Create | Read | Update | Delete |
|---|---|---|---|---|
| Item Master | Yes | Yes | Yes | Subject to database restrictions |
| BOM | Yes | Yes | Limited | Restricted |
| Subcontractors | Yes | Yes | Yes | Subject to database restrictions |
| Job Work | Yes | Yes | Limited | Restricted |
| Dispatch | Yes | Yes | No | No |
| Receipts | Yes | Yes | No | No |
| Stock Ledger | No | Yes | No | No |

Dispatch and receipt transactions are designed to preserve an audit history rather than allow ordinary editing or deletion.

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

Use your own Supabase project URL and publishable key. Never expose database passwords or secret/service-role keys in frontend code.

### Configure the database

The `supabase` directory contains:

- `schema.sql` – exported PostgreSQL database schema.
- `seed.sql` – sample master data.

Restore the schema and seed data into a new PostgreSQL database using PostgreSQL `psql`, in this order:

1. Restore `schema.sql`.
2. Restore `seed.sql`.

For example, using a PostgreSQL connection:

```bash
psql "YOUR_DATABASE_CONNECTION_STRING" -f supabase/schema.sql
psql "YOUR_DATABASE_CONNECTION_STRING" -f supabase/seed.sql
```

Use a secure connection and do not commit database credentials.

### Start the development server

```bash
npm run dev
```

Open the local URL displayed in the terminal.

## 9. Testing and Validation

Automated business-rule tests are implemented using Vitest.

Run tests:

```bash
npm test
```

Check code quality:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

The current test suite includes six tests covering:
- Positive quantity validation.
- Rejection of zero and negative quantities.
- Dispatch quantity limits.
- Factory stock sufficiency.
- Receipt quantity limits.
- Subcontractor process suitability.

The tests validate extracted business-rule functions; they do not replace integration tests against the live database.

## 10. Security

- Environment files are excluded from Git.
- Important business operations are handled through PostgreSQL functions.
- Transaction history is protected using database triggers.
- Row Level Security is enabled on the database tables.
- The current assessment version does not include user authentication.
- Some policies permit public access for assessment use and are not suitable for production.

Before production deployment, public policies should be replaced with authenticated, user-specific RLS policies and appropriate role-based permissions.

## 11. Assumptions and Current Limitations

- The current version is designed as an assessment project and does not include a complete user-role and permission system.
- Input material consumption and subcontractor-held stock reconciliation require further implementation and validation.
- Stock adjustment and transaction reversal workflows require additional implementation.
- Quantity precision should respect each item's unit of measurement.
- Database integration tests and additional security validation are still required.
- The current seed file contains sample master data and does not represent a complete production dataset.

## 12. Future Improvements

- Supabase authentication and role-based access control.
- Complete input material consumption and stock reconciliation.
- Stock adjustment and transaction reversal workflows.
- Advanced reports and analytics.
- Automated database integration tests.
- Improved audit logging and production security.

## 13. Author

**Aswani M S**

Manufacturing Job Work & Inventory Management System

Built with React, TypeScript, and Supabase.