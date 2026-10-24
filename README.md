# CampusPilot — Intelligent Faculty Substitution and Academic Timetable Management System

**Manikam Ramaswami College of Arts & Science (MRCAS)**  
*Department of Computer Science (DSA, FinTech & M.Sc)*  
*Academic Year 2026-27 — Odd Semester 2026*

---

## 1. Project Overview

CampusPilot is a production-grade academic management system designed to eliminate instructional disruption when faculty members are absent. It maintains permanent reference master timetables completely separate from daily operational schedules, running a deterministic substitution ranking engine that evaluates subject qualifications, schedule conflicts, and workload fatigue without guessing.

### Core Architectural Guarantees

1. **Dual-Timetable Architecture**: Master Timetables are 100% immutable reference baselines. When a faculty absence occurs, temporary changes are applied exclusively to the Operational Timetable for that specific date and period.
2. **Deterministic AI Substitution Engine**:
   - **Priority 1**: Direct & related subject qualified faculty (from maintained curriculum compatibility rules).
   - **Priority 2**: Available faculty in the department with zero confirmed schedule conflicts.
   - **Priority 3**: Automated Free Hour or Library Hour proposal if no faculty member is free.
   - **Explainable Rejection Radar**: Explicitly displays why every candidate was rejected (e.g., teaching another cohort, on approved leave, or fatigue limits).
   - **Workload Impact Score**: Calculated transparently as `(Current Workload / Max Limit * 40) + Subject Penalty + (Daily Periods * 8)`.
3. **Verified Source Data Preservation**:
   - **DSA First Year (I B.Sc CS DSA)**: Confirmed room number `"NLH 11"` (exact single space preserved).
   - **DSA Second Year (II-B.Sc CS [DSA])**: Preserved lowercase `"python"` spelling on D.O. 3 P2 and exact `"VAC 2"` spacing.
   - **DSA Third Year (III-B.Sc CS [DSA])**: Confirmed Room `"NLH09A"`, and D.O. 5, Period 2 entry `"Naan Mudhalvaan"`.
   - **M.Sc. CS First Year**: Populated with faculty allocations from original timetable (Dr.G.P, Mrs.N.M, Dr.DSP, Ms.M.K).
   - **FBT First Year (I B.Sc [Fin Tech])**: Confirmed Room `"NLH10"`, department `"Department of Computer Science (DSA, FinTech & M.Sc)"`, with all 36 verified periods imported from official college source document `IMG-20261020-WA0005_1__b0c2e16a.jpg`. Zero fabricated entries.
4. **Official Academic Calendar 2026 (PDF)**:
   - Odd Semester 2026: June 18, 2026 to November 30, 2026 (123 instructional days, Day Orders 1 to 6).
   - Confirmed only the 12 official working Saturdays (June 20, July 4, July 18, Aug 1, Aug 29, Sept 5, Sept 19, Oct 3, Oct 17, Oct 31, Nov 7, Nov 21).
   - Shared backend-derived current date in `Asia/Kolkata` timezone across all roles with an administrative simulation tool.
5. **Classroom Emergency Alerts & Real-Time Threads**:
   - Class Representatives (CR) report projector or hardware failures.
   - Admin and Faculty engage in persistent conversation threads to resolve issues.
6. **Workload Management**:
   - Calculated from genuine teaching assignments.
   - Combined classes (shared between multiple cohorts) are unified to prevent double-counting.

---

## 2. Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, React Router v7.
- **AI Studio Web Runtime**: Node.js v22, Express, WebAssembly SQLite (`sql.js`), Persistent database (`data/campuspilot.db`), JWT authentication, Bcrypt password hashing.
- **Academic / Windows Deployment Architecture**: Python 3.10+, Flask 3, SQLAlchemy, SQLite, `pytest`.
- **Database**: SQLite 3 with foreign key enforcement, indexes, and transactional integrity.

---

## 3. Demonstration Credentials

All accounts are pre-seeded with hashed passwords:

| Role | Username | Email | Password | Access Rights |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin@mrcas.edu.in` | `Admin@123` | Full administrative control, substitution engine, approvals, reports |
| **Faculty** | `dr.gp` | `gp@mrcas.edu.in` | `Faculty@123` | Teaching schedule, leave submission, assigned substitutions |
| **Faculty** | `mrs.nm` | `nm@mrcas.edu.in` | `Faculty@123` | Teaching schedule, leave submission |
| **Faculty** | `dr.dsp` | `dsp@mrcas.edu.in` | `Faculty@123` | Teaching schedule, leave submission |
| **Faculty** | `ms.mk` | `mk@mrcas.edu.in` | `Faculty@123` | Teaching schedule, leave submission |
| **CR (Class Rep)** | `cr.dsa3` | `crdsa3@mrcas.edu.in` | `CR@123` | Timetables, emergency alerts & reply threads |
| **Student** | `student` | `student@mrcas.edu.in` | `Student@123` | View all 5 master timetables, exam timetable, academic calendar |

*Note: In the login screen, instant demo login buttons are provided for fast evaluation.*

---

## 4. How to Run Locally on Windows

### Prerequisites

- **Node.js** v18+ or v20+ ([Download Node.js](https://nodejs.org/))
- **Python** 3.10+ (Optional for Flask backend)

### Fast Start (Integrated Web Application)

Open PowerShell or Command Prompt in the project root:

```powershell
# 1. Install frontend and backend npm dependencies
npm install

# 2. Start the integrated dev server (Port 3000)
npm run dev
```

Visit **`http://localhost:3000`** in your browser.

### Running Backend Tests

```powershell
# Run the unit test suite for the Intelligent Substitution Engine
npm test
```

### Running the Python Flask Backend (Windows / Local Python Environment)

```powershell
# Navigate to backend directory
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
.\venv\Scripts\activate

# Install requirements
pip install -r requirements.txt

# Run the Flask API server
python app.py
```

---

## 5. Directory Structure

```text
campuspilot/
├── backend/                  # Python Flask backend
│   ├── app.py                # Flask entry point
│   ├── config.py             # SQLite & Asia/Kolkata configuration
│   ├── requirements.txt      # Python dependencies
│   ├── models/               # SQLAlchemy models
│   └── tests/                # Automated Python tests
├── data/
│   └── campuspilot.db        # Persistent SQLite database binary file
├── public/
│   └── assets/aistudio/      # Original PDF calendar and timetable images
├── src/
│   ├── components/layout/    # AppLayout, Navbar, Date Header, Navigation
│   ├── context/              # AuthContext (JWT, session, notifications)
│   ├── pages/                # All 33 application views and dashboards
│   ├── server/               # Full-stack API & SQLite engine
│   │   ├── db.ts             # SQLite schema & official data seeding
│   │   ├── substitutionEngine.ts      # Deterministic AI ranking engine
│   │   ├── substitutionEngine.test.ts # Automated test suite
│   │   └── routes/           # REST endpoints (auth, timetables, leaves, etc.)
│   ├── services/api.ts       # Typed client API service
│   ├── types/index.ts        # TypeScript domain models
│   ├── App.tsx               # Main routing & RBAC protection
│   └── main.tsx              # React mounting
├── server.ts                 # Full-stack dev & production server on Port 3000
├── package.json              # Project scripts & packages
├── tsconfig.json             # TypeScript configuration
└── README.md                 # Documentation
```
