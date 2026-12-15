// ĐIỂM BẮT ĐẦU FRONTEND
// Nhiệm vụ: import React, App và CSS toàn cục; render App vào phần tử root.
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import "./styles/theme-tokens.css";
import "./index.css";
import "./styles/motion.css";
import "./styles/responsive.css";
import "./styles/theme.css";
import "./styles/stable-layout.css";
// CSS riêng cho các trang công khai, giữ thứ tự ưu tiên như style cũ.
import "./pages/crafts/CraftList.css";
import "./pages/crafts/CraftDetail.css";
import "./pages/artifacts/ArtifactList.css";
import "./i18n";
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
