# SpenderoSave_v1
Sistema web de gestión de gastos personales con autenticación de usuarios, categorías, presupuestos y gráficos, usando Supabase.

# SpenderoSave

Sistema web de gestión de gastos personales. Cada usuario crea su cuenta, registra ingresos y gastos, fija presupuestos por categoría y visualiza su situación financiera con gráficos. Los datos se guardan en Supabase y son privados para cada usuario.

<img width="1917" height="1078" alt="Screenshot 2026-12-19 001426" src="https://github.com/user-attachments/assets/96a792f2-e947-4804-a9a5-826adbfa4d87" />


## Características

- Registro e inicio de sesión de usuarios
- Ingresos y gastos: crear, editar, eliminar, buscar y filtrar
- Categorías personalizables con colores
- Presupuestos mensuales con barra de progreso y aviso al excederse
- Panel de resumen con gráficos del mes y de los últimos 6 meses
- Exportación de movimientos a CSV
- Diseño adaptable a celular y escritorio
- Seguridad a nivel de fila (RLS): cada usuario solo ve sus datos

## Tecnologías

- HTML, CSS y JavaScript
- [Supabase](https://supabase.com) (Auth y PostgreSQL)
- [Chart.js](https://www.chartjs.org)

## Instalación

1. Clona el repositorio:
   ```bash
   git clone https://github.com/[tu-usuario]/[tu-repositorio].git
   ```
2. Crea un proyecto en [supabase.com](https://supabase.com).
3. En *SQL Editor*, ejecuta el contenido de `schema.sql`.
4. En *Project Settings → API*, copia la **Project URL** y la **anon public key**.
5. En `index.html`, pega esos valores en `SUPABASE_URL` y `SUPABASE_KEY`.
6. Abre `index.html` en el navegador o súbelo a Netlify, Vercel o GitHub Pages.

> Usa solo la clave `anon`. Nunca subas la clave `service_role` al repositorio.

## Estructura

```
├── index.html   # Aplicación completa
├── schema.sql   # Tablas, seguridad (RLS) y categorías iniciales
└── README.md
```

## Mejoras futuras

- [ ] Modo oscuro
- [ ] Recuperación de contraseña
- [ ] Gastos recurrentes
- [ ] Metas de ahorro
- [ ] Reportes en PDF

## Autor

Michael Valdemar · Valdemarmichael87@gmail.com

## Licencia

MIT
