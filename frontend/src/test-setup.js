// I moduli si caricano in lazy: sotto carico il primo render può superare il secondo di default.
import { configure } from '@testing-library/dom';

configure({ asyncUtilTimeout: 5000 });
