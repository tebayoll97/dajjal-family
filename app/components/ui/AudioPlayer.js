export function AudioPlayer({
  src,
  label,
  emptyLabel = "No audio preview available",
  preload = "metadata",
  className = "",
}) {
  return (
    <div className={["ui-audio-player", className].filter(Boolean).join(" ")}>
      {label ? <span className="ui-audio-player__label">{label}</span> : null}
      {src ? (
        <audio
          className="ui-audio-player__control"
          controls
          controlsList="nodownload"
          preload={preload}
          src={src}
          aria-label={label || "Audio preview"}
        />
      ) : (
        <p className="ui-audio-player__empty">{emptyLabel}</p>
      )}
    </div>
  );
}
