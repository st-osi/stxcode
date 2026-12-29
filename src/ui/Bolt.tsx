import type { Dir, Mood } from "../engine/types.ts";

const ROTATION: Record<Dir, number> = { E: 0, S: 90, W: 180, N: 270 };

/** Bolt the robot, drawn facing right (+X). Rotates to match `dir`. */
export function Bolt(props: { dir: Dir; mood: Mood }) {
  const moodClass = () => {
    switch (props.mood) {
      case "bonk":
        return "animate-wiggle";
      case "win":
        return "animate-bounce";
      case "yay":
        return "scale-110";
      case "oops":
        return "opacity-80";
      default:
        return "";
    }
  };

  return (
    <div
      class="h-full w-full transition-transform duration-200 ease-out"
      style={{ transform: `rotate(${ROTATION[props.dir]}deg)` }}
    >
      <div class={`h-full w-full transition-transform duration-200 ${moodClass()}`}>
        <svg
          viewBox="0 0 100 100"
          class="h-full w-full drop-shadow-[0_4px_4px_rgba(0,0,0,0.35)]"
          aria-hidden="true"
        >
          {/* antenna */}
          <line
            x1="50"
            y1="24"
            x2="50"
            y2="12"
            stroke="#93c5fd"
            stroke-width="4"
            stroke-linecap="round"
          />
          <circle cx="50" cy="10" r="5" fill="#fb7185" stroke="#9f1239" stroke-width="2" />
          {/* body */}
          <rect
            x="18"
            y="22"
            width="64"
            height="56"
            rx="14"
            fill="#dbeafe"
            stroke="#1d4ed8"
            stroke-width="3.5"
          />
          {/* visor */}
          <rect x="42" y="32" width="35" height="24" rx="10" fill="#0f172a" />
          {/* eyes */}
          <circle cx="54" cy="44" r="4.2" fill="#5eead4" />
          <circle cx="68" cy="44" r="4.2" fill="#5eead4" />
          {/* smile */}
          <rect x="55" y="50" width="14" height="3.5" rx="1.8" fill="#5eead4" opacity="0.8" />
          {/* chest bolt */}
          <circle cx="32" cy="56" r="8" fill="#fbbf24" stroke="#b45309" stroke-width="2" />
          <path
            d="M33 50.5 L29 57 L32.5 57 L31 62 L36 55.5 L32.5 55.5 Z"
            fill="#b45309"
          />
          {/* wheels */}
          <circle cx="32" cy="82" r="7" fill="#475569" stroke="#1e293b" stroke-width="2.5" />
          <circle cx="32" cy="82" r="2.5" fill="#cbd5e1" />
          <circle cx="68" cy="82" r="7" fill="#475569" stroke="#1e293b" stroke-width="2.5" />
          <circle cx="68" cy="82" r="2.5" fill="#cbd5e1" />
        </svg>
      </div>
    </div>
  );
}
