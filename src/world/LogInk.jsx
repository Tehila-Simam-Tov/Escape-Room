import React from "react";

// Ink on real paper: letters whose edges bleed a little into the fibres (log-ink),
// and a rubber stamp that did not touch the paper everywhere (log-stamp). Used from the CSS as filter: url(#...).
export function LogInk() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <filter id="log-ink" x="-2%" y="-5%" width="104%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="grain" />
        <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.3" />
      </filter>
      <filter id="log-stamp" x="-6%" y="-6%" width="112%" height="112%">
        <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="9" result="edge" />
        <feDisplacementMap in="SourceGraphic" in2="edge" scale="2.2" result="rough" />
        <feTurbulence type="fractalNoise" baseFrequency=".07 .11" numOctaves="4" seed="21" result="worn" />
        <feColorMatrix in="worn" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5 0 0 0 -1.35" result="touch" />
        <feComposite in="rough" in2="touch" operator="in" />
      </filter>
    </svg>
  );
}
