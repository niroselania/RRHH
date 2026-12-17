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

## Novedades v1.1
- Nuevo diseño con la estética de patagonia-ar.com (blanco y negro, botones redondeados, portada con imagen, barra superior negra).
- Tablero: personas activas por local, eventuales, ingresos de los últimos 90 días, cumpleaños próximos (30 días), aniversarios del mes y gráfico por área.
- Tabla ordenable por columna, columna de antigüedad y etiqueta de estado. Filtro de estado con botones.
- Avisos en pantalla en lugar de ventanas emergentes. Al pasar a Baja se completa la fecha de baja.
- Validación de DNI, CUIL y email en la ficha.
- Seguridad: bloqueo de 15 minutos tras 5 claves incorrectas, cabeceras de seguridad y sin caché en datos.
- Registro de cambios (tabla `auditoria`, consulta en `/api/auditoria`): altas, ediciones, bajas, importaciones y exportaciones.
- Importación de Excel más rápida en planillas grandes.
