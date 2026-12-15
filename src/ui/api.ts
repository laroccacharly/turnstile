import { Option } from "effect"
import type { Action } from "../shared/schema.ts"

/** How the widget looks: https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/ */
export interface Appearance {
  readonly theme?: "auto" | "light" | "dark"
  readonly size?: "normal" | "flexible" | "compact"
  readonly appearance?: "always" | "execute" | "interaction-only"
}

/** What a widget is rendered with. */
export interface WidgetOptions extends Appearance {
  readonly sitekey: string
  readonly action: Action
}

/** The part of Turnstile's explicit-render API the library uses. */
export interface RenderOptions extends WidgetOptions {
  readonly callback: (token: string) => void
  readonly "expired-callback": () => void
  readonly "timeout-callback": () => void
  readonly "error-callback": (code: string) => void
}

export interface TurnstileApi {
  readonly render: (element: HTMLElement, options: RenderOptions) => string
  readonly remove: (widgetId: string) => void
}

declare global {
  interface Window {
    // The script defines it once it has loaded.
    // oxlint-disable-next-line ts-lint/no-undefined
    turnstile?: TurnstileApi | undefined
  }
}

/** Turnstile's API, once the script has loaded. */
export const loadedApi = () => Option.fromNullishOr(window.turnstile)
