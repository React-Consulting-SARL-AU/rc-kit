import { createContext, type ReactNode, useContext, useMemo } from "react"

export interface UiLabels {
  /** An `Intl` locale for numbers, dates and sorting: "fr-FR", "en-GB". */
  locale: string
  cancel: string
  save: string
  close: string
  confirm: string
  ok: string
  copy: string
  copied: string
  copyFailed: string
  search: string
  searchEmpty: string
  clearSearch: string
  loading: string
  required: string
  optional: string
  retry: string
  unsaved: string
  details: string
  stale: string
  discardTitle: string
  discardBody: string
  discardKeep: string
  discardLeave: string
  decrease: (label: string) => string
  increase: (label: string) => string
  chooseFile: string
  chooseFiles: string
  dropFiles: string
  removeFile: (name: string) => string
  previousMonth: string
  nextMonth: string
  previousYear: string
  nextYear: string
  chooseMonth: string
  pickDate: string
  pickPeriod: string
  clearDate: string
  startTime: string
  endTime: string
  openEnd: string
  pickStart: string
  pickEnd: string
  offlineTitle: string
  offlineBody: string
  forbiddenTitle: string
  forbiddenBody: string
  notFoundTitle: string
  notFoundBody: string
  errorTitle: string
  errorBody: string
  yes: string
  no: string
  currentColor: string
  useCustom: (value: string) => string
  showSuggestions: string
  untranslated: (language: string) => string
  missingTranslation: string
  languages: string
  editor: {
    toolbar: string
    bold: string
    italic: string
    underline: string
    bulletList: string
    orderedList: string
    blockquote: string
    link: string
    linkUrl: string
    linkPlaceholder: string
    linkInvalid: string
    linkApply: string
    linkRemove: string
    clear: string
    undo: string
    redo: string
  }
  devToolbar: {
    launcher: string
    title: string
    open: string
    close: string
    inbox: string
    inboxCount: (count: number) => string
    inboxEmptyTitle: string
    inboxEmptyBody: string
    inboxSelect: string
    inboxClear: string
    inboxClearFailed: string
    inboxBack: string
    inboxTo: string
    environment: string
    environmentName: string
    clearCache: string
    unavailable: (base: string) => string
  }
}

export const FRENCH_UI_LABELS: UiLabels = {
  locale: "fr-FR",
  cancel: "Annuler",
  save: "Enregistrer",
  close: "Fermer",
  confirm: "Confirmer",
  ok: "Valider",
  copy: "Copier",
  copied: "Copié",
  copyFailed: "Copie impossible.",
  search: "Rechercher",
  searchEmpty: "Aucun résultat.",
  clearSearch: "Effacer la recherche",
  loading: "Chargement…",
  required: "obligatoire",
  optional: "facultatif",
  retry: "Réessayer",
  unsaved: "Modifications non enregistrées",
  details: "Détails techniques",
  stale:
    "La dernière actualisation a échoué : les données affichées peuvent être anciennes.",
  discardTitle: "Abandonner les modifications ?",
  discardBody: "Ce que vous avez saisi sera perdu.",
  discardKeep: "Continuer la saisie",
  discardLeave: "Abandonner",
  decrease: (label) => `Diminuer ${label}`,
  increase: (label) => `Augmenter ${label}`,
  chooseFile: "Choisir un fichier",
  chooseFiles: "Choisir des fichiers",
  dropFiles: "ou déposez-les ici",
  removeFile: (name) => `Retirer ${name}`,
  previousMonth: "Mois précédent",
  nextMonth: "Mois suivant",
  previousYear: "Année précédente",
  nextYear: "Année suivante",
  chooseMonth: "Choisir le mois",
  pickDate: "Choisir une date",
  pickPeriod: "Choisir une période",
  clearDate: "Effacer",
  startTime: "Heure de début",
  endTime: "Heure de fin",
  openEnd: "Sans date de fin",
  pickStart: "Choisissez le premier jour",
  pickEnd: "Choisissez le dernier jour",
  offlineTitle: "Hors ligne",
  offlineBody: "Vérifiez la connexion, puis réessayez.",
  forbiddenTitle: "Accès refusé",
  forbiddenBody: "Votre compte n'a pas accès à cette page.",
  notFoundTitle: "Introuvable",
  notFoundBody: "Cet élément n'existe pas ou plus.",
  errorTitle: "Chargement impossible",
  errorBody: "Une erreur est survenue. Réessayez dans un instant.",
  yes: "Oui",
  no: "Non",
  currentColor: "Couleur actuelle",
  useCustom: (value) => `Utiliser « ${value} »`,
  showSuggestions: "Afficher les suggestions",
  untranslated: (language) => `${language} : à traduire`,
  missingTranslation:
    "Pas encore traduit : le texte de la première langue sera affiché.",
  languages: "Langues",
  editor: {
    toolbar: "Mise en forme",
    bold: "Gras",
    italic: "Italique",
    underline: "Souligné",
    bulletList: "Liste à puces",
    orderedList: "Liste numérotée",
    blockquote: "Citation",
    link: "Lien",
    linkUrl: "Adresse du lien",
    linkPlaceholder: "exemple.com",
    linkInvalid: "Adresse web ou e-mail invalide.",
    linkApply: "Appliquer",
    linkRemove: "Retirer le lien",
    clear: "Effacer la mise en forme",
    undo: "Annuler",
    redo: "Rétablir",
  },
  devToolbar: {
    launcher: "Dev",
    title: "Barre de dev",
    open: "Ouvrir la barre de dev",
    close: "Fermer la barre de dev",
    inbox: "Boîte mail",
    inboxCount: (count) => `${count} e-mail${count > 1 ? "s" : ""}`,
    inboxEmptyTitle: "Aucun e-mail",
    inboxEmptyBody:
      "En local, rien ne part vraiment : chaque e-mail envoyé par l'API (lien de connexion, invitation…) arrive ici.",
    inboxSelect: "Sélectionnez un e-mail.",
    inboxClear: "Vider la boîte",
    inboxClearFailed: "Impossible de vider la boîte.",
    inboxBack: "Retour à la liste",
    inboxTo: "À",
    environment: "Environnement",
    environmentName: "Environnement",
    clearCache: "Vider le cache",
    unavailable: (base) =>
      `Les routes ${base} ne répondent pas : vérifiez que ENVIRONMENT=local et que le plugin de dev est monté.`,
  },
}

const UiLabelsContext = createContext<UiLabels>(FRENCH_UI_LABELS)

export type UiLabelsOverrides = Partial<
  Omit<UiLabels, "editor" | "devToolbar">
> & {
  devToolbar?: Partial<UiLabels["devToolbar"]>
  editor?: Partial<UiLabels["editor"]>
}

/** Lets a project plug its own i18n into the shared components; unset keys keep the French defaults. */
export function UiLabelsProvider({
  labels,
  children,
}: {
  children: ReactNode
  labels: UiLabelsOverrides
}) {
  const value = useMemo(
    () => ({
      ...FRENCH_UI_LABELS,
      ...labels,
      editor: { ...FRENCH_UI_LABELS.editor, ...labels.editor },
      devToolbar: { ...FRENCH_UI_LABELS.devToolbar, ...labels.devToolbar },
    }),
    [labels]
  )

  return (
    <UiLabelsContext.Provider value={value}>
      {children}
    </UiLabelsContext.Provider>
  )
}

export function useUiLabels(): UiLabels {
  return useContext(UiLabelsContext)
}
