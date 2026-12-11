# SardarJi Mobile Master – mobile shop app (frontend)

React + Vite, mobile-first. No backend yet: all data is kept in the browser (localStorage) with sample data.

## Run
```
npm install
npm run dev        # open the shown address on your phone (same Wi-Fi)
npm run build      # production build in dist/
npm run build:single  # one self-contained index.html in dist-single/
```

Demo logins: owner / 1234 (full access), ali / 1111 and bilal / 2222 (workers).

## Structure
- `src/store.jsx` – data model + all actions (each one maps to a future API endpoint)
- `src/ui.jsx` – shared mobile UI parts (sheets, toasts, confirm dialog, inputs)
- `src/App.jsx` – login, navigation, bottom bar and + button, owner-only guard
- `src/pages/` – Home, Customers (+ add / detail / bill), Work (sales, repairs, EasyPaisa),
  Stock (inventory, suppliers), Money (expenses, cash & accounts), Admin (more, employees,
  password-locked reports, profile, settings, activity log)

## Notes for the backend
- Passwords are SHA-256 + salt here only for the demo; use bcrypt/argon2 on the server.
- Role checks exist in the UI and in `actions`; the server must enforce them again.
- Records are never hard-deleted: cancel = reversal entries, customer delete = soft delete.
