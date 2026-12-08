// GraphiQL uses the Monaco editor; this registers its web workers for Vite.
import './monacoWorkers';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './components/App';
import * as serviceWorker from './serviceWorker';
import { migrateLegacyTheme } from './utils/migrateLegacyTheme';

migrateLegacyTheme();

const container = document.getElementById('root') as HTMLElement;
const root = createRoot(container);

root.render(<App />);

// If you want your app to work offline and load faster, you can change
// unregister() to register() below. Note this comes with some pitfalls.
// Learn more about service workers: https://bit.ly/CRA-PWA
serviceWorker.unregister();
