import {AppSettings} from '../types';
import {buildApiEndpoint, normalizeApiUrl, parseApiErrorMessage} from '../services/apiClient';

export function buildFastApiUrl(baseUrl: string, routePath: string): string {
  return normalizeApiUrl(baseUrl, routePath);
}

export function getGroqEndpointUrl(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): string {
  return buildApiEndpoint(settings, '/groq/generate');
}

export {parseApiErrorMessage, buildApiEndpoint};
