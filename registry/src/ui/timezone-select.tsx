import { useMemo } from "react"
import { SearchSelect } from "@/components/ui/search-select"
import type {
  SelectControlProps,
  SelectGroup,
  SelectOption,
} from "@/components/ui/select"
import { useUiLabels } from "@/lib/ui-labels"

const DEFAULT_PREFERRED = ["Europe/Paris", "Africa/Casablanca", "UTC"]

/** IANA areas as UN M49 regions, so `Intl.DisplayNames` names them in the reader's language. */
const AREA_REGIONS: Record<string, string> = {
  Africa: "002",
  America: "019",
  Antarctica: "AQ",
  Asia: "142",
  Australia: "AU",
  Europe: "150",
  Pacific: "009",
}

function offsetLabel(zone: string, at: Date): string {
  const part = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(at)
    .find((entry) => entry.type === "timeZoneName")

  return part?.value.replace("GMT", "UTC") ?? "UTC"
}

function supportedZones(preferred: readonly string[]): string[] {
  const all =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [...preferred]

  return all.includes("UTC") ? all : [...all, "UTC"]
}

export type TimezoneSelectProps = Omit<
  SelectControlProps<string>,
  "options"
> & {
  /** The group of zones that belong to no continent (oceans, UTC offsets). */
  otherLabel: string
  /** Zones listed first, in this order. */
  preferred?: readonly string[]
  preferredLabel: string
}

/** Every IANA zone, the usual ones first, grouped by region, each with today's offset. */
export function TimezoneSelect({
  preferredLabel,
  otherLabel,
  preferred = DEFAULT_PREFERRED,
  ...props
}: TimezoneSelectProps) {
  const { locale } = useUiLabels()

  const options = useMemo((): SelectGroup[] => {
    const now = new Date()
    const names = new Intl.DisplayNames([locale], { type: "region" })
    const byRegion = new Map<string, SelectOption[]>()

    for (const zone of supportedZones(preferred)) {
      if (preferred.includes(zone)) {
        continue
      }

      const area = AREA_REGIONS[zone.split("/")[0] ?? ""]
      const region = area ? (names.of(area) ?? otherLabel) : otherLabel
      const city = zone.slice(zone.indexOf("/") + 1).replaceAll("_", " ")
      const list = byRegion.get(region) ?? []

      list.push({ hint: offsetLabel(zone, now), label: city, value: zone })
      byRegion.set(region, list)
    }

    const first = {
      label: preferredLabel,
      options: preferred.map((zone) => ({
        hint: offsetLabel(zone, now),
        label: zone.replaceAll("_", " "),
        value: zone,
      })),
    }
    const regions = [...byRegion.entries()]
      .toSorted(([a], [b]) => {
        if (a === otherLabel || b === otherLabel) {
          return Number(a === otherLabel) - Number(b === otherLabel)
        }

        return a.localeCompare(b, locale)
      })
      .map(([label, zones]) => ({ label, options: zones }))

    return [first, ...regions]
  }, [preferredLabel, otherLabel, preferred, locale])

  return <SearchSelect options={options} {...props} />
}
