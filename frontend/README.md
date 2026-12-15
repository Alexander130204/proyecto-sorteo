# Web de Sorteos (Vite + React)

Cliente web para la API de sorteos (`backend/`).

## Requisitos
- Node.js + npm
- API backend corriendo (por defecto en `http://localhost:3000/api`)

## Configuración
1. Copia el archivo de entorno:
   ```bash
   cp .env.example .env
   ```
2. Ajusta la URL de la API si es necesario:
   ```env
   VITE_API_URL=http://localhost:3000/api
   ```

## Ejecutar
```bash
cd frontend
npm install
npm run dev
```

App: `http://localhost:5173`

## Funcionalidades
- Login con JWT (guarda token en `localStorage`).
- Rutas protegidas por sesión y rol.
- **Sorteos** (manager/admin): crear, ver, editar, abrir/cerrar, agregar/quitar participantes.
- **Realizar sorteo** y **eliminar sorteo**: solo gerente.
- **Usuarios** (solo gerente): listar, crear (admin/manager), activar/desactivar, eliminar.

## Credenciales demo (seed del backend)
- Email: `gerente@demo.com`
- Password: `Gerente123!`
