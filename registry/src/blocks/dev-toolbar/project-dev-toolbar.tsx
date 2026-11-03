import {
  DevToolbar,
  type DevToolbarProps,
} from "@/components/dev-toolbar/dev-toolbar"

/** The project's own toolbar: add its panels, actions and entries here, they stay out of production builds. */
export function ProjectDevToolbar(props: DevToolbarProps) {
  return <DevToolbar {...props} />
}
