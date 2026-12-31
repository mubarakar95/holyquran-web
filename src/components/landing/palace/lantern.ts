import { drawing, star } from "@/components/journey/film/kit";
import { some } from "@/components/journey/film/time";

/** The pierced side of a lantern. Light is what comes through it. */
export const pierced = () =>
  drawing(512, 256, (pen) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 512, 256);
    for (let side = 0; side < 8; side++) {
      const x = side * 64 + 32;
      const g = pen.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#a8501a");
      g.addColorStop(0.55, "#ffbf62");
      g.addColorStop(1, "#ffe6b0");
      pen.fillStyle = g;
      // A pointed window in each, with a lattice of stars.
      pen.beginPath();
      pen.moveTo(x - 22, 244);
      pen.lineTo(x - 22, 74);
      pen.quadraticCurveTo(x - 20, 34, x, 14);
      pen.quadraticCurveTo(x + 20, 34, x + 22, 74);
      pen.lineTo(x + 22, 244);
      pen.fill();
      pen.save();
      pen.clip();
      pen.strokeStyle = "#1a0a04";
      pen.lineWidth = 2.6;
      for (let k = 0; k < 5; k++) {
        star(pen, x, 62 + k * 42, 21);
        pen.stroke();
        star(pen, x, 62 + k * 42, 8);
        pen.stroke();
      }
      pen.restore();
    }
  });

/** The glazed roof of one, with gold down its ribs. */
export const glazed = () =>
  drawing(512, 128, (pen) => {
    const g = pen.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#062f36");
    g.addColorStop(1, "#0d5a60");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 33; x++) {
        pen.fillStyle = `rgba(${some(x * 7 + y) > 0.5 ? "120,215,205" : "0,20,26"},${0.05 + some(x + y * 31) * 0.14})`;
        pen.fillRect(x * 16 - (y % 2) * 8, y * 13, 15, 12);
      }
    pen.fillStyle = "#e0ad58";
    for (let i = 0; i < 9; i++) pen.fillRect(i * 64 - 3, 0, 6, 128);
    pen.fillRect(0, 110, 512, 7);
  });
