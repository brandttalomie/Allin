# Claims Operating System V3 Beta

V3 is the production-oriented rebuild of the claims workflow prototype.

Goals:
- Move away from single-file HTML.
- Introduce a real backend and database.
- Add role-based permissions and auditability.
- Preserve the current operating model: Dashboard, Intake, Claims, Customization, and Manager Controls.

Planned stack:
- Frontend: React + TypeScript + Vite
- Backend: NestJS + TypeScript
- Database: PostgreSQL
- Auth: local auth first, SSO-ready later

Project layout:
- `docs/` architecture, data model, permissions, and beta plan
- `frontend/` V3 user interface
- `backend/` API, auth, workflow rules, and persistence
- `shared/` shared types and contracts

Immediate next build targets:
1. Lock the V3 data contracts.
2. Build the backend auth/claims/settings foundation.
3. Recreate the current tabs as modular frontend routes.
