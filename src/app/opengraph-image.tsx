import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
          justifyContent: "flex-end",
          padding: 80,
          color: "#10261c",
          background: "linear-gradient(135deg, #d6f5dd, #7fdcae 45%, #189a78)",
        }}
      >
        <div style={{ fontSize: 92, letterSpacing: -4 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 38, marginTop: 12 }}>Read, search and listen in Arabic, English and Malayalam</div>
      </div>
    ),
    size,
  );
}
