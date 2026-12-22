import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// Başka sekmede hesap değiştiğinde önceki kapsamın belleğini kullanma.
window.addEventListener("storage", (e) => {
  if (e.key === "cbm.session" && location.pathname.startsWith("/app"))
    location.reload();
});
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
