# RRHH - Base de personal

Node 22 + Express + SQLite, en un contenedor.

## Portainer
1. Stacks > Add stack > Repository, con la URL de este repo (si es privado, activar Authentication y usar un token de GitHub).
2. Compose path: `docker-compose.yml`
3. Environment variables: `ADMIN_PASSWORD` (obligatoria) y `RRHH_PORT` (opcional, por defecto 8095).
4. Deploy the stack y entrar a `http://IP_DEL_SERVIDOR:8095`

## Datos
- La base queda en el volumen `rrhh-data` (`/data/rrhh.db`). Actualizar el stack no la borra.
- Importar/Exportar Excel desde la app. La importación cruza por Nombre + Apellido.
- No subir planillas con personal al repo. No exponer la app a internet (usar LAN o VPN).
