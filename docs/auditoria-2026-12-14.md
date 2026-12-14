# IAE Logística | Auditoría del 14 de diciembre de 2026

Revisión de la aplicación local y comprobación de solo lectura del proyecto Supabase. Los cambios no están desplegados. No se hicieron pruebas de escritura ni envíos a voluntarios en producción.

## Hallazgos y correcciones

| Prioridad | Situación observada | Cambio y criterio de aceptación |
| --- | --- | --- |
| Alta | Al pulsar Intro en un checklist se podía confirmar una línea con una incidencia seleccionada. | El formulario y la acción de servidor rechazan la confirmación contradictoria. Se mantienen los datos si falla el guardado. |
| Alta | Una actualización lenta de existencias podía sustituir el resultado de otro código. | Solo la lectura vigente puede actualizar la pantalla. Un destino recibe el total exacto de envases; si hay varios se conserva el reparto manual. Se mantiene la confirmación. |
| Alta | El primer estado ofrecido al solicitante podía ser la cancelación. | Hace falta elegir el estado expresamente. Si falla el envío de una solicitud se conservan cantidad y notas. |
| Media | Al entrar sin sesión desde un QR se perdía la ruta original. | El acceso conserva el destino interno, incluidas las búsquedas. Si el recurso no está disponible se ofrece una salida sin revelar datos de otra sede. |
| Media | El panel mezclaba tareas de perfiles distintos. | Acciones por permisos, primeros pasos, buscador por tareas y artículos, recuentos de solicitudes y revisiones en curso. |
| Media | Era difícil leer tablas y formularios estrechos en el móvil. | Registros con etiquetas en solicitudes, material personal y voluntarios. Ajustes en inventario, lotes, cajas y QR. |
| Media | Había consultas independientes secuenciales, búsquedas lineales repetidas y carga anticipada del generador de QR. | Lecturas en paralelo donde no dependen de otras, índices en memoria por identificador y generación de QR bajo demanda. La ficha se valida antes de cargar información auxiliar. |

## Evidencias

- Pasaron 296 pruebas (`npm test`), incluyendo permisos por sede, altas y entregas, importaciones, catálogo y tallas, existencias, operaciones, códigos, checklists y solicitudes. Las pruebas SQL usan PostgreSQL local mediante PGlite, no la base alojada.
- `npm run lint`, `npm run typecheck`, `git diff --check` y `npm run build` correctos. Compilación en copia aislada, con variables de prueba. Next.js 15.5.29. `npm audit` sin vulnerabilidades conocidas en el momento de revisión.
- Chrome con datos simulados: inicio y cierre de sesión, entrada a caja desde QR, reanudación del checklist, fallo simulado al guardar una incidencia, generación de QR, búsqueda por teclado, apertura de solicitud y consulta de entregas. Revisión en escritorio y anchos móviles de 320 y 390 px.
- Referencia de compilación: 103 kB de JavaScript inicial compartido, 110 kB en la lista de inventario y 143 kB en recepción, incluyendo lo compartido. No son mediciones de velocidad de la red, de los lectores físicos ni del servidor de producción.

## Supabase y puesta en servicio

1. **Salud.** Tras la restauración, el panel indicaba «Healthy» pero Health Advisor aún mostraba «Database process is down». Una petición HEAD a la API de sedes devolvió HTTP 200 sin descargar filas. Volver a consultar el asesor antes de desplegar; si persiste, revisar los registros de Postgres y consultar a soporte. La respuesta de la API por sí sola no acredita que todos los servicios funcionen.
2. **Avisos.** El panel indicaba 29 advertencias de seguridad y 28 de rendimiento, sin errores en esos dos asesores. Entre las visibles: funciones con privilegios del propietario accesibles a usuarios identificados y evaluación repetida de identidad en políticas. En el esquema local comprobamos que las funciones públicas SECURITY DEFINER tienen ruta de búsqueda fijada y no son ejecutables por usuarios anónimos. No se ha comprobado individualmente cada aviso en producción. Revisar la necesidad y los permisos de cada función antes de revocar accesos.
3. **SQL opcional.** [Actualización de políticas](../supabase/upgrade-policy-plans.sql) para instalaciones al día. Cambia las expresiones de 14 políticas; 12 consultan directamente la identidad. Sigue la [recomendación de Supabase sobre RLS](https://supabase.com/docs/guides/database/postgres/row-level-security#rls-performance-recommendations). No es necesaria para la interfaz. Comparar primero las políticas instaladas, probar en una réplica y hacer copia de seguridad. No ejecutar install.sql sobre la base existente. Tras la actualización repetir las pruebas por rol y comprobar los asesores.
4. **Prueba antes de publicar.** Usar cuentas de ensayo de dos sedes en un entorno de pruebas. Confirmar activación y recuperación por correo, acceso de lector a su sede, creación de ficha por editor, alta y reparto por administrador y petición de material por voluntario. Probar con cámara real, códigos impresos y luz de almacén. Verificar que repetir una recepción tras perder conexión no duplica el stock y que una incidencia no se convierte en conforme.
5. **Rendimiento.** Medir con el mismo volumen de datos y red antes y después del despliegue. Separar primer acceso de navegación posterior y registrar mediana y percentil 95 de inicio de sesión, inventario, ficha, recepción y checklist. No se ha realizado una prueba de carga sobre producción.
