import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/saira-stencil-one/latin.css';
import '@fontsource-variable/saira/index.css';
import './styles.css';
import App from './App';

const root = document.getElementById('root');
if (!root) throw new Error('Missing root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
