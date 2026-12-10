import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";
import "./v5.css";
import "./workspace.css";

const root = ReactDOM.createRoot(document.getElementById("root")!);

async function start() {
  if (window.location.pathname === "/share") {
    const { SharedRoom } = await import("./components/SharedRoom");
    root.render(<React.StrictMode><SharedRoom /></React.StrictMode>);
    return;
  }

  const [{ default: App }, { Analytics }, { SpeedInsights }] = await Promise.all([
    import("./App"),
    import("@vercel/analytics/react"),
    import("@vercel/speed-insights/react"),
  ]);
  root.render(
    <React.StrictMode>
      <App />
      <Analytics />
      <SpeedInsights />
    </React.StrictMode>,
  );
}

void start();
