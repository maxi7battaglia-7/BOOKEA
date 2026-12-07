# De dónde salen las skills de esta carpeta

| Skill | Origen | Versión | Licencia |
|---|---|---|---|
| `marca-bookea` | propia (la marca de Bookea) | — | la del repo; letras OFL (en `assets/fuentes`) |
| `banana` | github.com/AgriciDaniel/banana-claude (`skills/banana`) | 3.1.0, commit 08e329b 2026-10-21 | MIT (`banana/LICENSE`) |
| `algorithmic-art` | github.com/anthropics/skills | commit e4bb5d9 2026-11-16 | Apache 2.0 (`LICENSE.txt`) |
| `slack-gif-creator` | github.com/anthropics/skills | commit e4bb5d9 2026-11-16 | Apache 2.0 (`LICENSE.txt`) |
| `theme-factory` | github.com/anthropics/skills | commit e4bb5d9 2026-11-16 | Apache 2.0 (`LICENSE.txt`) |
| `prospecting` | github.com/coreyhaines31/marketingskills (`skills/prospecting`) | 1.8.0, commit b985a4d 2026-12-06 | MIT (`prospecting/LICENSE`) |

Se copiaron tal cual (30/11); a `banana` se le sumó `.banana-claude-install.json` (la marca que deja su instalador, para que su `scripts/doctor.py` la reconozca). Para actualizarlas, volver a copiar la carpeta desde su origen. `banana` necesita Python 3.11+ y una clave de Gemini (ver `marca-bookea/references/imagenes-ia.md`: nunca en el chat ni en el repo).

`prospecting` (buscar negocios para Bookea) se copió tal cual el 7/12, con la licencia del repo de origen. Lo propio de Bookea (rubros, zona, cómo puntuar, columnas y reglas) no va en la skill sino en `.claude/product-marketing.md`, que ella lee primero: así se puede actualizar sin perderlo.
