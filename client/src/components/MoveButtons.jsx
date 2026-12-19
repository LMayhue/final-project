// The ▲ / ▼ buttons that move one row up or down a list (the catalog editor
// pages). They're disabled at the ends of the list.
//   name:   what the row is called, for screen readers ("Move Pipe up")
//   onMove: called with "up" or "down"
function MoveButtons({ name, isFirst, isLast, onMove }) {
  return (
    <div className="language-move">
      <button
        type="button"
        className="btn btn-secondary btn-small"
        aria-label={`Move ${name} up`}
        title="Move up"
        disabled={isFirst}
        onClick={() => onMove("up")}
      >
        ▲
      </button>
      <button
        type="button"
        className="btn btn-secondary btn-small"
        aria-label={`Move ${name} down`}
        title="Move down"
        disabled={isLast}
        onClick={() => onMove("down")}
      >
        ▼
      </button>
    </div>
  );
}

export default MoveButtons;
