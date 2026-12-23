import React from "react";
import gate01 from "../../img/pictures-extra_image2.webp";
import gate02 from "../../img/pictures-extra_image3.webp";
import gate03 from "../../img/pictures-extra_image5.webp";
import gate04 from "../../img/pictures_image9.webp";
import gate05 from "../../img/escape-room_image2.webp";
import gate06 from "../../img/pictures_image16.webp";
import gate07 from "../../img/escape-room_image25.webp";
import gate08 from "../../img/pictures_image7.webp";
import gate09 from "../../img/pictures_image12.webp";
import gate10 from "../../img/pictures_image15.webp";
import gate11 from "../../img/pictures_image19.webp";
import gate12 from "../../img/pictures_image22.webp";
import doorWood from "../../img/escape-room_image11.webp";
import keyImg from "../assets/fx/key-gold.png";
import chestOpenImg from "../assets/fx/chest-open.png";
import chestClosedImg from "../assets/fx/chest-closed.png";
import chestRedImg from "../assets/fx/chest-red.png";
import coinsImg from "../assets/fx/coins.png";
import watchImg from "../assets/fx/watch.png";
import gemsImg from "../assets/fx/gems.png";

// Each room's gate: a photograph of its world, and its colors (frame, light).
export const GATE_THEMES = {
  1: { a: "#2f7f7a", b: "#c9a35a", glow: "#e6cf9a", name: "שער הזכוכית המגדלת" },
  2: { a: "#8a5a36", b: "#d9a55a", glow: "#ecd2a4", name: "שער המכתבים" },
  3: { a: "#a8875a", b: "#e8cf96", glow: "#f2e2bc", name: "שער האור" },
  4: { a: "#a85f34", b: "#e0a040", glow: "#f0c987", name: "שער השעונים" },
  5: { a: "#8f5634", b: "#d4b06a", glow: "#ead7ac", name: "שער ההקלטות" },
  6: { a: "#6e4a2c", b: "#c9a356", glow: "#e8d3a2", name: "שער הספרייה" },
  7: { a: "#6d7a43", b: "#d6b26a", glow: "#e9d7a8", name: "שער הארכיון" },
  8: { a: "#7d6a4e", b: "#3f8f88", glow: "#e3d3b0", name: "שער הצופן" },
  9: { a: "#a06a2c", b: "#e0b85a", glow: "#f0d698", name: "שער האוצר" },
  10: { a: "#a8563a", b: "#efe0c4", glow: "#f1dcc6", name: "שער הדיוקן" },
  11: { a: "#2e6f6a", b: "#e6d3a6", glow: "#e9dbb6", name: "שער אולם הכללים" },
  12: { a: "#8f3a2a", b: "#e2b65a", glow: "#f0d39a", name: "שער הלב" },
};

export const GATE_IMAGES = { 1: gate01, 2: gate02, 3: gate03, 4: gate04, 5: gate05, 6: gate06, 7: gate07, 8: gate08, 9: gate09, 10: gate10, 11: gate11, 12: gate12 };

// Cut-out photographs (transparent background) used in scenes and games.
export const FX = { key: keyImg, chestOpen: chestOpenImg, chestClosed: chestClosedImg, chestRed: chestRedImg, coins: coinsImg, watch: watchImg, gems: gemsImg, doorWood };

export function gateStyle(id) {
  const t = GATE_THEMES[id] || GATE_THEMES[1];
  return { "--gate-a": t.a, "--gate-b": t.b, "--gate-glow": t.glow, "--gate-img": `url("${GATE_IMAGES[id]}")`, "--door-img": `url("${doorWood}")` };
}

// A round, glowing window onto the room's photograph.
export function GateEmblem({ id, className = "" }) {
  return (
    <span className={`gate-photo-emblem ${className}`} style={gateStyle(id)} aria-hidden="true">
      <img src={GATE_IMAGES[id]} alt="" />
    </span>
  );
}

// The golden key (a real photograph, cut out).
export function GoldenKey({ className = "" }) {
  return <img className={`golden-key-img ${className}`} src={keyImg} alt="" aria-hidden="true" draggable="false" />;
}
