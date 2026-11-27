import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import { CompanyBrandingProvider } from "./context/CompanyBrandingContext";
import { CompanyBrandingHead } from "./components/CompanyBrandingHead";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";

import "./index.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error('Root element with id "root" was not found.');
}

ReactDOM.createRoot(rootElement).render(
  <BrowserRouter>
    <ThemeProvider>
      <AuthProvider>
        <CompanyBrandingProvider>
          <CompanyBrandingHead />
          <App />
        </CompanyBrandingProvider>
      </AuthProvider>
    </ThemeProvider>
  </BrowserRouter>,
);
