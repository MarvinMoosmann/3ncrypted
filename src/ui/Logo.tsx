export function Logo({ big = false }: { big?: boolean }) {
  return (
    <div class={`logo ${big ? "logo-big" : ""}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path
          d="M20 28v-6a12 12 0 0 1 24 0v6"
          fill="none"
          stroke="currentColor"
          stroke-width="5"
          stroke-linecap="round"
        />
        <rect x="14" y="28" width="36" height="26" rx="6" fill="currentColor" />
        <text
          x="32"
          y="48"
          font-family="ui-monospace, monospace"
          font-size="16"
          font-weight="700"
          text-anchor="middle"
          fill="var(--bg)"
        >
          3
        </text>
      </svg>
      <span class="logo-text">
        <b>3</b>ncrypted
      </span>
    </div>
  );
}
