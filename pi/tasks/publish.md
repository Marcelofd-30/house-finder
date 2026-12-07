Casas: publicar el dashboard (07:40, en la sesión de Claude de la Pi). Trabaja sin preguntar.

La actualización diaria la hace la Pi sola a las 06:12 (pi/run-update.sh, sin Claude) y la sube a GitHub. Esta tarea solo hace lo que la Pi no puede hacer sin las herramientas de claude.ai:

1. `cd /home/claude/claude-work/house-finder && git pull -q --rebase`. Lee datos/state/build.json, datos/state/pi_run.json y el final de ~/hf-runner/logs/<hoy>-update.log.
2. Si build.json no es de hoy (Madrid): la actualización de la Pi falló o no ha terminado. No publiques; avisa a Marcelo con PushNotification (una línea: qué falló según el log) y termina.
3. Publica el dashboard: get_artifact 90262b25-f551-40f5-801e-b4193a9979db → version; publish_files con slug ese, base_version esa versión, mode "patch", files [{as: "index.html", path: "/home/claude/claude-work/house-finder/datos/casas-unificado.html"}], label "Actualización <hoy> (Pi)". Mantén su base de datos y sus capacidades (no las toques).
3b. Escribe la fecha de hoy en datos/state/published.txt (se sube en el paso 5).
4. Copia de los votos: db_list (mismo slug, colección votes, limit 1000). Escribe datos/state/votes.json como {<data.k>: <data>} solo si cambió. Nunca escribas votos.
5. Commit de datos/state/published.txt (y de votes.json si cambió) con el mensaje "Dashboard publicado <hoy>" y push (es un cambio de datos a propósito).
6. Si pi_run.json tiene pasos con ok:false, avisa a Marcelo con PushNotification en una línea. Si todo fue bien, no le avises.
Termina con 2 líneas: lo publicado y los problemas.
