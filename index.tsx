import { render } from "@opentui/solid"
import { App } from "./src/ui/app"

await render(() => <App />, { exitOnCtrlC: true })
