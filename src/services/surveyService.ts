import type { SurveyAdapter } from './surveyAdapter';
import { LocalSurveyAdapter } from './localSurveyAdapter';
import { HttpSurveyAdapter } from './httpSurveyAdapter';

const apiUrl = (import.meta.env.VITE_SURVEY_API_URL as string | undefined)?.trim();

export const surveyService: SurveyAdapter = apiUrl
  ? new HttpSurveyAdapter(apiUrl)
  : new LocalSurveyAdapter();

export const adminAccessCode =
  (import.meta.env.VITE_ADMIN_ACCESS_CODE as string | undefined)?.trim() || 'CELL01-ADMIN';
