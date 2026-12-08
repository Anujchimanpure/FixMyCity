# Fix My City · Ahilyanagar Civic Issue Platform

A full-stack community-powered civic issue reporting and resolution web application for **Ahilyanagar, Maharashtra**, built with a modular **Node.js + SQLite** backend and a separated **React + Leaflet + Tailwind** frontend using the Road-Sign Civic theme.

## Project Structure

```text
├── server/
│   ├── server.js                    # HTTP server, static file & upload serving, shutdown
│   ├── config.js                    # Environment & path configuration
│   ├── db/
│   │   ├── schema.sql               # Relational SQLite schema & indexes
│   │   ├── database.js              # node:sqlite connection, WAL mode, transactions
│   │   └── seed.js                  # Initial Ahilyanagar sample dataset seeder
│   ├── middleware/
│   │   └── auth.js                  # Bearer token parsing & role guards
│   ├── routes/
│   │   └── router.js                # REST API route dispatcher
│   ├── controllers/
│   │   ├── authController.js        # Register, login, session profile
│   │   ├── issueController.js       # CRUD, filters, upvotes, comments
│   │   ├── notificationController.js# Notification feed & read states
│   │   └── adminController.js       # Analytics, status/dept updates, proof upload, reset
│   └── utils/
│       ├── crypto.js                # scrypt password hashing & HMAC-SHA256 JWT tokens
│       ├── http.js                  # JSON body parser, static file server, error responses
│       └── uploads.js               # Image validation & disk persistence
├── public/
│   ├── index.html                   # App shell
│   ├── css/theme.css                # Road-Sign Civic palette, light/dark themes, print styles
│   └── js/
│       ├── i18n/translations.js     # English, Marathi, Hindi translations
│       ├── utils/
│       │   ├── constants.js         # Categories, statuses, wards, severities, helpers
│       │   └── cvEngine.js          # Browser Canvas Offscreen Pixel CV classifier
│       ├── services/api.js          # REST API client
│       ├── context/                 # Auth, I18n, and Toast React contexts
│       ├── components/              # Router, Navbar, IssueCard, IssueMap, Common UI
│       ├── pages/                   # Home, Auth, Report, IssueDetail, MyIssues, Admin
│       └── App.jsx                  # App routes & guards
├── data/                            # SQLite database storage (fixmycity.db)
├── uploads/                         # Uploaded issue & repair proof photos
└── tests/
    └── api.test.js                  # Automated Node integration tests
```

## Running the Project

Requires **Node.js 22.5+** (tested on Node v24.21.0; uses built-in `node:sqlite`, zero external `npm install` needed).

```bash
# Start the server (auto-creates & seeds SQLite database on first run)
node server/server.js

# Run the automated API & database integration test suite
node --test tests/api.test.js

# Force re-seed the SQLite database
node server/db/seed.js --force
```

Then open **http://localhost:3000** in your browser.

### Demo Accounts
- **Citizen:** `citizen@civic.test` / `password123`
- **Admin:** `admin@civic.test` / `password123`
