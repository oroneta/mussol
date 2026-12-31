import { createRoot } from "react-dom/client";
import { App } from "./App";
import { newMission } from "./store";
import "./styles.css";
newMission();
createRoot(document.getElementById("root")!).render(<App />);
