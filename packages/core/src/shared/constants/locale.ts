/** Shared default nav labels (EN first + common Google Forms UI locales). */
export const DEFAULT_LABELS = {
  next: [
    "Next",
    "Volgende", // nl
    "Dalej", // pl
    "Siguiente", // es
    "Suivant", // fr
    "Weiter", // de
    "Avanti", // it
    "Próximo", // pt
    "Далее", // ru
  ],
  back: [
    "Back",
    "Vorige", // nl
    "Wstecz", // pl
    "Atrás", // es
    "Précédent", // fr
    "Zurück", // de
    "Indietro", // it
    "Anterior", // pt
    "Назад", // ru
  ],
  submit: [
    "Submit",
    "Verzenden", // nl
    "Prześlij", // pl
    "Enviar", // es/pt
    "Envoyer", // fr
    "Senden", // de
    "Invia", // it
    "Отправить", // ru
  ],
} as const;

/** Google Forms internal button jsnames — language-independent. */
export const GFORM_BUTTON_JSNAME = {
  next: "OCpkoe",
  back: "FnZeRd",
  submit: "M2UYVd",
} as const;
