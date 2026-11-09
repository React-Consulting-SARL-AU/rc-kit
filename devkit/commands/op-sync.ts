import { syncDevSecrets } from "../lib/op-sync"
import { type Command, loadProjectConfig } from "./context"

export const opSync: Command = {
  usage: "rc op:sync",
  summary: "écrit les secrets de dev (projet Infisical) dans les devEnvFiles",
  details:
    "Fusionne les secrets de l'environnement dev du projet Infisical (infisical.projectId) dans chaque devEnvFiles[] (filtre include/exclude, clés generate créées sur le poste). Sans la CLI `infisical` ou sans session, affiche un avis et sort en 0 : les fichiers existants restent tels quels. Surcharges : INFISICAL_PROJECT_ID, INFISICAL_ENV_DEV.",
  run(context) {
    const results = syncDevSecrets({ loaded: loadProjectConfig(context) })

    for (const result of results) {
      const generated =
        result.generated > 0 ? `, ${result.generated} générée(s)` : ""
      const status = result.changed ? "" : " (inchangé)"

      console.log(
        `  ${result.path} : ${result.synced} clé(s) synchronisée(s)${generated}${status}`
      )
    }

    return 0
  },
}
