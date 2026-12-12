# DeliciasNegrita · Pastelería artesanal

Catálogo público y panel privado para costos, recetas, pedidos y producción. Los datos se guardan en Supabase; la moneda del negocio es CLP y las fechas de entrega usan `America/Santiago`.

## Configuración

1. Crea un proyecto Supabase y copia `.env.example` a `.env.local`; completa `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Ejecuta, en orden, `supabase/migrations/202612110001_initial_schema.sql`, `supabase/migrations/202612110002_deliciasnegrita_owner_access.sql`, `supabase/migrations/202612110003_table_permissions.sql` y `supabase/migrations/202612110004_admin_users.sql` en el SQL Editor del proyecto.
3. En Supabase Auth, crea la cuenta de Kim con su correo y desactiva los registros públicos. No hay alta pública de cuentas.
4. Reemplaza el correo en `supabase/bootstrap-owner.sql` por el de Kim y ejecútalo en el SQL Editor una sola vez. Así se crea DeliciasNegrita y se vincula su cuenta como única dueña.
5. Inicia el sitio con `npm run dev`. El catálogo público es `/`; Kim entra al panel privado en `/login` y `/panel`.

La app verifica sesión y membresía de **owner/admin** en el servidor; RLS permite a Kim invitar y quitar administradores, mientras los administradores invitados operan el panel sin gestionar usuarios. Para invitaciones, configura `SUPABASE_SERVICE_ROLE_KEY` solo en el servidor y `NEXT_PUBLIC_SITE_URL` con el dominio actual. En Supabase Auth, agrega `http://localhost:3000/auth/callback` y `https://deliciasnegrita.vercel.app/auth/callback` a los Redirect URLs permitidos y configura el Site URL de producción. El catálogo solo lee productos publicados. Para capturar mensajes entrantes de WhatsApp, configura además `WHATSAPP_APP_SECRET` y `WHATSAPP_VERIFY_TOKEN`; registra `https://TU-DOMINIO/api/webhooks/whatsapp` como webhook de Meta, suscríbelo a `messages` y guarda el `phone_number_id` del negocio desde el panel. El webhook valida la firma, evita duplicados y crea una cotización en Pedidos; Kim completa fecha y precio antes de confirmar. El enlace `wa.me` solo abre el chat y no registra nada hasta que Meta envía el mensaje al webhook.

`SUPABASE_SERVICE_ROLE_KEY` y los secretos de Meta son solo de servidor; nunca uses el prefijo `NEXT_PUBLIC_` para ellos ni los compartas en el repositorio. La clave `anon` pública está protegida por RLS.

## Comprobaciones

```bash
npm run lint
npm run build
```
