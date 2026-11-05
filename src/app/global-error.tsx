"use client";

import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error("CINNOIR global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ background: "#09090B", color: "#EDEAE3", fontFamily: "sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div>
            <h1>CINNOIR needs a fresh take.</h1>
            <p style={{ color: "#77777F" }}>Reload the page to restore the cinematic experience.</p>
            <button type="button" onClick={() => window.location.reload()}>Reload</button>
          </div>
        </main>
      </body>
    </html>
  );
}
