import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {MasterConfigProvider} from './context/MasterConfigContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MasterConfigProvider>
      <App />
    </MasterConfigProvider>
  </StrictMode>,
);
