import { useSound } from "./SoundProvider";

export default function MuteButton() {
  const { muted, toggleMute } = useSound();
  return (
    <button
      onClick={toggleMute}
      aria-label={muted ? "Unmute sound" : "Mute sound"}
      style={{
        position: "fixed", bottom: 24, right: 24, zIndex: 50,
        width: 48, height: 48, borderRadius: "50%",
        border: "1px solid rgba(255,255,255,0.2)",
        background: "rgba(20,20,20,0.7)", color: "#fff", cursor: "pointer",
      }}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}