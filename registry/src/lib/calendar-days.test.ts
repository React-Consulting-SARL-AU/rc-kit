import { describe, expect, test } from "bun:test"
import {
  addDays,
  addMonths,
  clampDay,
  formatDay,
  monthStart,
  monthWeeks,
  todayIso,
  weekStart,
  weekdayNames,
} from "./calendar-days"

describe("jours du calendrier", () => {
  test("le jour courant suit le fuseau local, pas UTC", () => {
    expect(todayIso(new Date(2026, 10, 6, 23, 59))).toBe("2026-11-06")
    expect(todayIso(new Date(2026, 0, 1, 0, 1))).toBe("2026-01-01")
  })

  test("changer de mois garde le jour quand il existe", () => {
    expect(addMonths("2026-03-15", 1)).toBe("2026-04-15")
    expect(addMonths("2026-01-01", -1)).toBe("2025-12-01")
    expect(addMonths("2026-01-01", 12)).toBe("2027-01-01")
  })

  test("changer de mois se cale sur le dernier jour d'un mois plus court", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29")
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28")
  })

  test("les jours traversent les changements d'heure sans décalage", () => {
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30")
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26")
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31")
  })

  test("la semaine commence le lundi", () => {
    expect(weekStart("2026-11-06")).toBe("2026-11-02")
    expect(weekStart("2026-11-02")).toBe("2026-11-02")
    expect(weekStart("2026-11-01")).toBe("2026-10-26")
  })

  test("un mois couvre des semaines entières, sans semaine vide à la fin", () => {
    const weeks = monthWeeks("2026-11-01")

    expect(weeks).toHaveLength(6)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(weeks[0]?.[0]).toBe("2026-10-26")
    expect(weeks.at(-1)?.at(-1)).toBe("2026-12-06")
    expect(monthWeeks("2027-02-01")).toHaveLength(4)
  })

  test("un jour reste dans ses bornes", () => {
    expect(clampDay("2026-11-06", "2026-11-10")).toBe("2026-11-10")
    expect(clampDay("2026-11-06", undefined, "2026-11-01")).toBe("2026-11-01")
    expect(clampDay("2026-11-06", "2026-11-01", "2026-11-30")).toBe(
      "2026-11-06"
    )
  })

  test("le premier jour du mois se déduit d'un jour", () => {
    expect(monthStart("2026-11-06")).toBe("2026-11-01")
  })

  test("le format ne dépend pas du fuseau du navigateur", () => {
    expect(formatDay("2026-11-06", "fr-FR", { day: "numeric" })).toBe("6")
    expect(weekdayNames("fr-FR")[0]).toEqual({ long: "lundi", short: "lu" })
  })
})
