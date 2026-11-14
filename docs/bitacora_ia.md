# Bitácora de Consultas a la IA

> Registro acumulativo de los prompts y consultas técnicas realizadas a la IA
> durante el desarrollo del proyecto. Conforme a la normativa de evaluación, la IA
> actúa solo como asesor/revisor: no genera código fuente de la aplicación.

---

### Consulta #1 - 2026-11-14
* **Módulo / Archivo revisado:** Repositorio completo (backend, frontend, docker-compose, migraciones, README)
* **Prompt / Consulta realizada:** > "Actúa como Asesor Técnico, Arquitecto y Auditor de Documentación del proyecto 'Aplicación de Gestión de Inventarios con Sincronización a una API Externa'. Inspecciona lo que tengo actualmente en el repositorio, crea la carpeta docs/ con las plantillas iniciales de arquitectura.md, bitacora_ia.md y diagramas/.gitkeep, y dime qué archivos detectas hasta ahora."
* **Orientación / Validación aplicada:** Se realizó la primera auditoría del repositorio. Se detectaron: backend Express con CRUD completo (`GET/POST/PUT/DELETE /api/products`), endpoint `POST /api/sync` que lanza el worker `src/sync/worker.js` (consumo de FakeStoreAPI + registro en `sync_logs`), migración SQL con tablas `categories`/`products`/`sync_logs`, scaffold de frontend React+Vite, y orquestación Docker con 3 contenedores. Se crearon las plantillas de documentación (`docs/arquitectura.md`, `docs/bitacora_ia.md`, `docs/diagramas/.gitkeep`) y se documentaron tecnologías, contrato de API detectado, decisiones de despliegue Docker y guía de ejecución. Se dejaron registrados riesgos de auditoría (respuestas hardcodeadas en `/api/sync`, categoría fija en el worker, `DB_HOST` faltante en `.env.example`, estado `OUT_OF_SYNC` sin uso, ausencia de cron de sincronización automática).

### Consulta #2 - 2026-11-14
* **Módulo / Archivo revisado:** `docs/` (documentación técnica del proyecto)
* **Prompt / Consulta realizada:** > "Súbelos al repo"
* **Orientación / Validación aplicada:** Se confirmó el flujo de versionado de la documentación: commit del contenido de `docs/` (arquitectura, bitácora y placeholder de diagramas) en la rama `main` y push a GitHub. Se recordó al equipo la buena práctica de no versionar credenciales ni tokens (`.env` permanece en `.gitignore`) y de subir solo archivos Markdown de documentación, no código de la aplicación.
