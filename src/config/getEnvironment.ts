import { environmentOf } from './environmentHosts';

export const getEnvironment = () => environmentOf(window.location);
