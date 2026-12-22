// Shared display formatting.
export function format(s){return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`}
