import '@fontsource/anton/400.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource-variable/inter-tight/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './styles/base.css';
import './styles/owner.css';

import { initDashboard } from './owner/dashboard.js';
import { personalisation, personalise } from './ui/personalise.js';

personalise(personalisation());
initDashboard();
