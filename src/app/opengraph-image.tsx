import { ImageResponse } from "next/og";
import { LOGO } from "@/lib/logo";
import { SITE_NAME } from "@/lib/site";

export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const { cx, cy, r } = LOGO.light;
const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO.box}"><g fill="#2b0a31"><path d="${LOGO.letters}"/><g transform="${LOGO.at}"><path fill-rule="evenodd" d="${LOGO.moon}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#e8480f"/></g></g></svg>`;

/** What is shown where a link to the site is shared. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 90,
          color: "#2b0a31",
          background: "linear-gradient(120deg, #c6cdff, #ffbfe0 45%, #ffd3b4)",
        }}
      >
        <img alt="" src={`data:image/svg+xml;utf8,${encodeURIComponent(logo)}`} width={900} height={226} />
        <div style={{ fontSize: 38, marginTop: 26 }}>Read, listen and memorise, with meanings in 25 languages</div>
      </div>
    ),
    size,
  );
}
