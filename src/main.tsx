import ReactDOM from "react-dom/client";
import App from "./App";
import { SoundProvider } from "./SoundProvider";
import MuteButton from "./MuteButton";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <SoundProvider>
    <App />
    <MuteButton />
  </SoundProvider>
);