import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import './estilo.css';
import { App } from './App';
import { Protecao } from './Protecao';

createRoot(document.getElementById('root')!).render(<StrictMode><Protecao><App /></Protecao></StrictMode>);
