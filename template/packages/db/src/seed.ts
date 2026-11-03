import { insertSql } from "./sql"

const DEMO_MESSAGES = [
  {
    id: "demo-message-1",
    name: "Camille Martin",
    email: "camille@example.com",
    body: "Bonjour, je souhaiterais un devis pour la refonte de notre site.",
    hoursAgo: 2,
  },
  {
    id: "demo-message-2",
    name: "Yanis Benali",
    email: "yanis@example.com",
    body: "Pouvez-vous me rappeler cette semaine au sujet de votre offre ?",
    hoursAgo: 26,
  },
]

const HOUR_MS = 60 * 60 * 1000

/** Example contact messages for the local database; fixed ids make it safe to run again. */
export function demoSeedSql(now: Date = new Date()): string {
  return DEMO_MESSAGES.map(({ hoursAgo, ...message }) =>
    insertSql("message", {
      ...message,
      createdAt: new Date(now.getTime() - hoursAgo * HOUR_MS),
    })
  ).join("\n")
}
