# VeriPest V3

Sistema de gestión para empresas de control de plagas.

## Tecnologías

- **Next.js 15.2.6** (App Router)
- **React 19.0.1**
- **Supabase** (Base de datos y autenticación)
- **TypeScript**
- **Tailwind CSS**

## Variables de Entorno

Crea un archivo `.env.local` en la raíz del proyecto con las siguientes variables:

\`\`\`env
NEXT_PUBLIC_SUPABASE_URL=tu_url_de_supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
\`\`\`

Estas variables las puedes encontrar en tu dashboard de Supabase en **Settings → API**.

## Instalación

\`\`\`bash
npm install
\`\`\`

## Desarrollo

\`\`\`bash
npm run dev
\`\`\`

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## Deploy en Vercel

1. Conecta tu repositorio de GitHub a Vercel
2. Configura las variables de entorno en Vercel (Settings → Environment Variables)
3. Vercel detectará automáticamente Next.js y hará el deploy

## Seguridad

Este proyecto está actualizado con las últimas versiones de Next.js y React para mitigar la vulnerabilidad CVE-2025-55182.
