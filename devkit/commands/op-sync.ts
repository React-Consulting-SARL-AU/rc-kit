import { syncDevSecrets } from "../lib/op-sync"
import { type Command, loadProjectConfig } from "./context"

export const opSync: Command = {
  usage: "rc op:sync",
  summary: "écrit les secrets de dev (note 1Password) dans les devEnvFiles",
  details:
    "Fusionne les champs de onePassword.items.dev dans chaque devEnvFiles[] (filtre include/exclude, clés generate créées sur le poste). Sans `op` ou sans session, affiche un avis et sort en 0 : les fichiers existants restent tels quels. Surcharges : OP_VAULT, OP_ITEM_DEV.",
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
