import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import Status from "./Status.jsx";
import "./index.css";

// /s/토큰 → 사장님 진행 현황 페이지, 그 외 → 거래처 온보딩 화면
const m = window.location.pathname.match(/^\/s\/([A-Za-z0-9_-]{24,64})\/?$/);

ReactDOM.createRoot(document.getElementById("root")).render(m ? <Status token={m[1]} /> : <App />);
