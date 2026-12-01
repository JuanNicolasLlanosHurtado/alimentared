# AlimentaRed

Plataforma web para conectar comercios con excedentes de alimentos y fundaciones o comedores comunitarios de Pereira y el Eje Cafetero (ODS 2: Hambre Cero, ODS 11 de forma indirecta).

Proyecto final de Metodología de Programación IV, Universidad Católica de Pereira.
Integrantes: Nicolás Llanos (Backend y Base de Datos) y Jaime Salazar (Frontend y Documentación).

## Tecnologías
Node.js, Express, EJS, Bootstrap 5, MongoDB con Mongoose, bcryptjs, express-session con connect-mongo.

## Cómo ejecutarlo en tu computador
1. Instala Node.js 18 o superior.
2. Crea un clúster gratuito en MongoDB Atlas y copia su cadena de conexión.
3. En esta carpeta ejecuta:
   ```
   npm install
   cp .env.example .env     # en Windows: copy .env.example .env
   ```
4. Edita `.env` con tu `MONGODB_URI` y un `SESSION_SECRET` largo.
5. Ejecuta `npm start` y abre http://localhost:3000

## Roles
- `donor_citizen` (Donante): publica, edita y elimina sus lotes (CRUD) y ve su estado.
- `administrator_manager` (Fundación): ve el catálogo, filtra por vencimiento, reserva, marca como entregado o cancela.

## Estructura (MVC)
```
server.js            arranque, sesiones y middlewares
config/db.js         conexión a MongoDB
models/              User.js y Donation.js (relación donante -> User)
controllers/         authController.js y donationController.js
routes/              auth.js y donations.js
middleware/auth.js   requireLogin, requireRole, guestOnly
views/               EJS con parciales (head, navbar, footer)
public/              CSS, logo y favicon
```

## Despliegue gratuito (Render)
1. Sube el proyecto a GitHub (el `.gitignore` ya excluye `.env`).
2. En Render crea un Web Service con ese repositorio: Build `npm install`, Start `npm start`.
3. Agrega las variables `MONGODB_URI`, `SESSION_SECRET` y `NODE_ENV=production`.
4. En MongoDB Atlas, Network Access, permite el acceso desde cualquier IP (0.0.0.0/0) para que Render se conecte.

## Mapa con los requerimientos del curso
1. Arquitectura modular: rutas, controladores, modelos y vistas parciales.
2. Autenticación y roles: bcryptjs, sesiones y control por rol.
3. MongoDB con Mongoose: colecciones `users` y `donations` relacionadas.
4. CRUD completo de donaciones con validaciones (servidor y formulario).
5. Despliegue en URL pública con plataformas gratuitas (ver arriba).
6. Documento investigativo con antecedentes: pendiente para la entrega final.

## Mejoras posibles
Filtro por distancia con geolocalización, protección CSRF, límite de intentos de inicio de sesión y notificaciones por correo.

## Vistas del sistema
- `/` Inicio, `/acerca` Acerca del proyecto (públicas)
- `/registro` y `/login`
- `/donaciones` Panel (donante: sus lotes; fundación: catálogo y reservas)
- `/donaciones/nueva` y `/donaciones/:id/editar` Formulario (CRUD)
- `/donaciones/:id` Detalle del lote (con datos de contacto una vez reservado)
- `/historial` Lotes entregados y vencidos
- `/reportes` Indicadores, gráficas (Chart.js), impacto de la plataforma y exportación a PDF con Imprimir
- `/perfil` Edición de datos y cambio de contraseña

## Flujo de reservas y mensajes
1. La fundación **solicita** un lote (estado `solicitado`) y puede preguntar antes por el chat.
2. El donante **acepta** (pasa a `reservado`) o **rechaza** (el lote vuelve a `disponible`, con motivo opcional).
3. Donante y fundación coordinan la recogida en `/mensajes`; el sistema agrega avisos automáticos al chat.
4. La fundación marca el lote como `entregado`. La fundación también puede cancelar su solicitud o reserva.

## Entrega y avisos de rechazo
- Cada lote tiene un tipo de entrega: `recoger`, `enviar` o `ambas`; el catálogo se puede filtrar por ese dato.
- Si el donante rechaza una solicitud, la fundación ve un aviso rojo en su panel (con el motivo si lo hay) hasta que pulsa "Entendido".

## Cuentas de demostración
Ejecuta `npm run seed` (con el `.env` apuntando a la base que quieras usar, local o Atlas):
- Donante: `donante.demo@alimentared.com` / `Demo2026*`
- Fundación: `fundacion.demo@alimentared.com` / `Demo2026*`

Crea lotes de ejemplo en los estados disponible, solicitado, reservado y entregado, con mensajes, para mostrar todo el flujo en la sustentación. Es seguro repetirlo: solo reemplaza los datos de esas dos cuentas.
