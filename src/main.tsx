import ReactDOM from "react-dom/client";
import "./index.css";   // <- whatever your original file was
import App from "./App";
import { SoundProvider } from "./SoundProvider";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <SoundProvider>
    <App />
    </SoundProvider>
);