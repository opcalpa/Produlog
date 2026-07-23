import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import App from './App';
import AuthGuard from './components/auth/AuthGuard';
import DemoPage from './components/demo/DemoPage';
import ShareViewer from './components/share/ShareViewer';
import PrivacyPolicy from './components/legal/PrivacyPolicy';
import TermsOfService from './components/legal/TermsOfService';
import PricingPage from './components/auth/PricingPage';
import ErrorBoundary from './components/common/ErrorBoundary';
import ConsentBanner from './components/common/ConsentBanner';
import { installGlobalErrorReporting } from './lib/errorReporting';
import './index.css';
// Direction B "Instrument" design system — tokens + .pl-* primitives global,
// dark reset scoped to .pl-root so the still-Tailwind app is unchanged.
import './styles/produlog-system.css';

installGlobalErrorReporting();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
    <BrowserRouter>
      <Routes>
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/tos" element={<TermsOfService />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/demo/*" element={<DemoPage />} />
        <Route path="/share/:id" element={<ShareViewer />} />
        <Route path="/*" element={
          <AuthGuard>
            <App />
          </AuthGuard>
        } />
      </Routes>
    </BrowserRouter>
    <ConsentBanner />
    </ErrorBoundary>
  </React.StrictMode>
);
