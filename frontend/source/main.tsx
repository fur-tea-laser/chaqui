import { render } from "preact"
import { CaquiApp } from "./CaquiApp.tsx"
import "./global.scss"

const rootElement = document.getElementById("app")
render(<CaquiApp />, rootElement!)