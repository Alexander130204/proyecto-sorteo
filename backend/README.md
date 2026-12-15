# API de Sorteos (NestJS + PostgreSQL + JWT)

Backend para una app de sorteos con **2 tipos de usuarios** y permisos por rol.

## Roles y permisos

### Gerente (`manager`)
- Iniciar sesión.
- Ver su perfil.
- **Usuarios**: crear usuarios (admins o gerentes), listar, ver, editar y eliminar usuarios.
- **Sorteos**: crear, listar, ver, editar, abrir/cerrar, agregar/quitar participantes.
- **Acción crítica**: realizar el sorteo (`draw`) y eliminar sorteos.

### Administrador (`admin`)
- Iniciar sesión.
- Ver su perfil.
- **Usuarios**: crear usuarios (solo rol `admin`). No puede listar/editar/eliminar otros usuarios ni asignar rol gerente.
- **Sorteos**: crear, listar, ver, editar, abrir/cerrar, agregar/quitar participantes.
- **No puede**: realizar el sorteo (`draw`) ni eliminar sorteos.

> La protección se aplica con JWT + guard de roles (`RolesGuard`) en cada endpoint.

## Stack
- NestJS (TypeScript)
- PostgreSQL + TypeORM
- Auth con JWT (`/api/auth/login`)
- Validación con `class-validator`

## Estructura
```
backend/
  src/
    auth/        # login, JWT strategy
    users/       # gestión de usuarios y roles
    raffles/     # sorteos, participantes, realizar sorteo
    common/      # guards, decorators, enums
    app.module.ts
    main.ts
```

## Configuración

1. Copia el archivo de entorno:
   ```bash
   cp .env.example .env
   ```
2. Ajusta las credenciales de PostgreSQL y el `JWT_SECRET`.

Variables importantes (`.env.example`):
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`
- `JWT_SECRET`, `JWT_EXPIRES_IN`
- `SEED_MANAGER_*` para crear el primer gerente automáticamente.

## Ejecución

```bash
cd backend
npm install
npm run start:dev
```

La API queda en: `http://localhost:3000/api`

> Nota: `synchronize: true` está activado para el MVP (crea tablas automáticamente). Para producción, desactívalo y usa migraciones.

## Seed inicial (primer gerente)
Al iniciar, si la tabla `users` está vacía, se crea automáticamente un gerente con:
- email: `SEED_MANAGER_EMAIL` (por defecto `gerente@demo.com`)
- password: `SEED_MANAGER_PASSWORD` (por defecto `Gerente123!`)

Esto permite hacer el primer login y crear el resto de usuarios.

## Endpoints principales

### Auth
- `POST /api/auth/login` — body: `{ "email", "password" }` → devuelve `access_token`
- `GET /api/auth/profile` — perfil del usuario autenticado (Bearer token)

### Users (requiere Bearer token)
- `POST /api/users` — crear usuario (manager/admin; solo manager puede asignar rol manager)
- `GET /api/users` — listar usuarios (**solo manager**)
- `GET /api/users/me` — mi perfil
- `GET /api/users/:id` — ver usuario (**solo manager**)
- `PATCH /api/users/:id` — editar usuario (**solo manager**)
- `DELETE /api/users/:id` — eliminar usuario (**solo manager**)

### Raffles (requiere Bearer token)
- `POST /api/raffles` — crear sorteo
- `GET /api/raffles` — listar sorteos
- `GET /api/raffles/:id` — ver sorteo
- `PATCH /api/raffles/:id` — editar sorteo / cambiar estado (`draft|open|closed|drawn`)
- `POST /api/raffles/:id/participants` — agregar participante `{ "name": "..." }` (solo si está `open`)
- `DELETE /api/raffles/:id/participants` — quitar participante `{ "name": "..." }` (solo si está `open`)
- `POST /api/raffles/:id/draw` — **realizar sorteo (solo manager)**
- `DELETE /api/raffles/:id` — eliminar sorteo (**solo manager**)

## Flujo típico
1. Login como gerente (seed).
2. Gerente crea administradores.
3. Manager/Admin crea un sorteo (`draft`).
4. Pasa a `open` y se cargan participantes.
5. (Opcional) pasa a `closed`.
6. Gerente ejecuta `POST /api/raffles/:id/draw` para elegir ganador al azar.

## Modelo de sorteo (MVP)
- `participants`: lista de nombres (array de strings).
- `winnerName` y `drawnAt` se completan al realizar el sorteo.
- Estados: `draft` → `open` → `closed` → `drawn` (con validación de transiciones).
