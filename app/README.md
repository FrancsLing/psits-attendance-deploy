# PSITS Attendance

Full-stack JavaScript monorepo boilerplate. No application logic yet.

## Stack

- Frontend: vanilla JavaScript (ES Modules)
- Backend: Node.js + Express.js
- Mock database: JSON Server

## Layout

```text
app/
├── frontend/          # presentation and API consumption
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   └── styles/
│   ├── index.html
│   └── package.json
├── backend/           # Express API
│   ├── src/
│   │   ├── config/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── middlewares/
│   │   ├── validators/
│   │   ├── utils/
│   │   └── server.js
│   └── package.json
├── data/
│   └── json_data/
│       └── db.json
├── docs/
│   ├── architecture.md
│   ├── requirements.md
│   └── api-documentation.md
├── .gitignore
└── README.md
```

## Separation of concerns

| Layer | Responsibility |
| ----- | -------------- |
| frontend | presentation and API consumption |
| routes | API endpoint definitions |
| controllers | HTTP request and response handling |
| services | business logic and application rules |
| repositories | data access and JSON Server communication |
| middlewares | cross-cutting HTTP concerns |
| validators | request input validation |
| data | JSON Server persistence files |

The frontend never reads the JSON database file directly. The backend reaches JSON Server
through the repository layer only.

## Status

Boilerplate only. JavaScript files are empty, no dependencies are installed, and no endpoints,
authentication, or database logic exist.
