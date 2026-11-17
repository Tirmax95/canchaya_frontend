# Arquitectura del frontend CanchaYa

El web replica la idea hexagonal del backend: el dominio no conoce Next.js, y los adaptadores (páginas + route handlers) empujan datos hacia adentro.

## Capas

1. **Domain** — Tipos, Zod y reglas de disponibilidad. Sin `fetch`, sin cookies.
2. **Application** — Orquesta repositorios en paralelo (`Promise.all` + `Map`) para no hacer N+1 al pintar catálogo o reservas.
3. **Data** — Únicos que hablan con NestJS. Traducen snake/camel y **eliminan `passwordHash`**.
4. **Core** — Cliente HTTP con timeout, `AppError` y sesión firmada.
5. **App / Features** — Adaptadores de UI y BFF.

## Seguridad

- Cookie `httpOnly`, `SameSite=Lax`, `Secure` en producción.
- Payload de sesión firmado con HMAC-SHA256 y comparado en tiempo constante.
- Mutaciones admin: `requireStaff()`.
- Cancelar reserva: dueño o staff (`canManageReservation`) para evitar IDOR.
- Crear reserva: `userId` sale de la sesión, no del body.
- Imágenes remotas: solo `http`/`https`.

## Portal de pagos (Wompi)

- `features/payments/wompi-payment-portal.tsx` cobra Tarjeta, Nequi, PSE, Botón Bancolombia y QR dentro de CanchaYa, en `/reservas/[id]/pagar` y en el pago de inscripciones a eventos. Bre-B sigue como transferencia a la llave (la liquida el super admin).
- La tarjeta se tokeniza en el navegador directo contra `https://{sandbox|production}.wompi.co/v1/tokens/cards` con la llave pública: el número nunca pasa por el BFF ni por el backend. Por eso la CSP permite esos dos hosts en `connect-src`.
- El BFF solo reenvía medio, aceptación de contratos y datos del pagador (validados con `directPaymentSchema`). El monto y la referencia los pone el backend.
- El estado se consulta cada 4 s (máx. ~5 min) en `GET /api/.../payments/:reference/status`; el backend pregunta a Wompi con la llave privada y aplica el resultado. Las redirecciones al banco solo aceptan `https`.
- Para que funcione con dinero real, el super admin carga en `/admin/pagos` las llaves de producción de Wompi: pública, privada, secreto de integridad y secreto de eventos, y en Wompi se registra la URL de eventos `https://<api>/payments/webhooks/wompi`.

## Contrato del backend usado

| Recurso | Rutas NestJS |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/user/:id`, `PUT /auth/user/:id`, `GET /auth/user/:id/roles`, `POST /auth/logout` |
| Sedes | `/establishment/create\|get\|get/:id\|update/:id\|delete/:id` |
| Canchas | `/field/create\|get\|get/:id\|update/:id\|delete/:id` |
| Reservas | `/reservations`, `/reservations/user/:userId`, `/reservations/field/:fieldId`, `PUT .../cancel\|confirm` |
| Portal de pagos | `GET /payments/wompi/portal`, `POST /reservations/:id/payments/wompi`, `GET /reservations/:id/payments/:reference/status`, `POST /events/registrations/:id/checkout/wompi`, `GET /events/registrations/:id/checkout/:reference/status` |
