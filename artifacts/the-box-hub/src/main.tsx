import { createRoot } from "react-dom/client";
import App from "./App";
import ScreenErrorBoundary from "./components/ScreenErrorBoundary";
import "./index.css";

createRoot(document.getElementById("root")!).render(<ScreenErrorBoundary><App /></ScreenErrorBoundary>);
