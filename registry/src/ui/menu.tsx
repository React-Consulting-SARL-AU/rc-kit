import { Menu as BaseMenu } from "@base-ui/react/menu"
import type { LucideIcon } from "lucide-react"
import { Fragment, type ReactElement } from "react"
import { cn } from "@/lib/utils"

export interface MenuAction {
  danger?: boolean
  disabled?: boolean
  icon?: LucideIcon
  label: string
  onSelect: () => void
}

export interface MenuProps {
  align?: "start" | "center" | "end"
  /** Groups are separated by a rule: put destructive actions in the last one. */
  groups: readonly (readonly MenuAction[])[]
  /** The button that opens the menu: often an `IconButton` with `EllipsisVertical`. */
  trigger: ReactElement<Record<string, unknown>>
}

export function Menu({ trigger, groups, align = "end" }: MenuProps) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner
          align={align}
          className="z-60 outline-none"
          collisionPadding={12}
          sideOffset={6}
        >
          <BaseMenu.Popup className="min-w-48 origin-(--transform-origin) rounded-md border border-line bg-surface py-1 shadow-lg outline-none transition-[opacity,transform] duration-150 ease-out-expo data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0 motion-reduce:transition-none">
            {groups.map((group, index) => (
              <Fragment key={group.map((action) => action.label).join("|")}>
                {index > 0 ? (
                  <BaseMenu.Separator className="mx-2 my-1 h-px bg-line" />
                ) : null}
                {group.map((action) => (
                  <BaseMenu.Item
                    className={cn(
                      "mx-1 flex min-h-9 cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 text-sm outline-none pointer-coarse:min-h-11",
                      "data-[disabled]:cursor-not-allowed data-[disabled]:text-ink-4",
                      action.danger
                        ? "text-danger data-[highlighted]:bg-danger-soft"
                        : "text-ink data-[highlighted]:bg-accent-soft"
                    )}
                    disabled={action.disabled}
                    key={action.label}
                    onClick={action.onSelect}
                  >
                    {action.icon ? (
                      <action.icon
                        aria-hidden="true"
                        className="size-4 shrink-0"
                      />
                    ) : null}
                    {action.label}
                  </BaseMenu.Item>
                ))}
              </Fragment>
            ))}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  )
}
