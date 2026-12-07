Email diario del buscador de casas de Marcelo y Bruna, ejecutado en la Raspberry Pi de la cocina (pi/run-task.sh mail). Trabaja sin preguntar nada.

El repo ya está clonado y al día en $HF_REPO (variable de entorno); DATOS = $HF_REPO/datos. No uses add_repo ni clones nada. Node, Playwright (NODE_PATH) y Chromium (HF_CHROME) ya están listos: no instales nada.

1. (Si HF_DRY=1, salta este paso.) Lee DATOS/state/build.json y DATOS/state/last_mail.txt.
   - Si last_mail.txt ya tiene la fecha de hoy (Madrid): el email de hoy ya se envió. Termina sin hacer nada más.
   - Si "today" de build.json NO es hoy y la hora en Madrid es anterior a las 20:00: la actualización aún no ha terminado. Termina sin hacer nada; otra ejecución lo volverá a mirar.
   - Si no, sigue (a partir de las 20:00 se envía aunque los datos sean de otro día, con el aviso del paso 4 de MAIL.md).
2. Lee DATOS/update/MAIL.md y síguelo desde el paso 2 hasta el 6, trabajando en DATOS, con estos cambios:
   - Paso 2: no instales Playwright.
   - Paso 2b: si tienes mcp__claude-artifacts__db_list, exporta los votos como dice MAIL.md (nunca escribas votos). En la Pi normalmente NO está: entonces usa el state/votes.json que ya hay en el repo (lo guarda la actualización diaria) y NO lo sobrescribas. Solo si el último commit que tocó votes.json (`git log -1 --format=%cs -- datos/state/votes.json`) tiene más de 3 días, añade al final del email: «Tus 👍/👎 pueden no estar al día (copia del <fecha>)».
   - Dashboard: si DATOS/state/published.txt no tiene la fecha de hoy, añade al final del email (antes del último </div> de state/mail.html y al final de state/mail.txt): «El dashboard no se actualizó hoy (la tarea de publicar no se ejecutó); los datos del email sí están al día.»
   - Paso 3: `cd $HF_REPO/datos && node update/mail.js <hoy> --since --log`.
   - Paso 5: envía con mcp__claude_ai_Gmail__send_message SOLO a marcelo_fd@hotmail.com y brunaadekassia@gmail.com.
   - Paso 6: commit y push desde $HF_REPO (git ya tiene permiso).
3. Si HF_DRY=1 (prueba): haz los pasos 2b y 3, pero NO envíes el email. En su lugar llama a mcp__claude_ai_Gmail__list_labels solo para comprobar que Gmail responde. No cambies last_mail.txt, no hagas commit ni push. Termina con: asunto, número de votos leídos, y si Gmail respondió.

Reglas: no uses pisos.com; nunca escribas contraseñas; no envíes a nadie más; si algo falla 3 veces, no envíes nada y explica por qué al final.
Termina siempre con un resumen de 2–3 líneas.
