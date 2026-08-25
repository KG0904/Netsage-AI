import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
});

// Cases
export const getCases = (filters = {}) => api.get('/cases', { params: filters });
export const getCase = (caseId) => api.get(`/cases/${caseId}`);
export const getFilterOptions = () => api.get('/cases/meta/filters');

// Diagnosis
export const diagnoseCase = (data) => api.post('/diagnose', data);

// Reviews
export const submitReview = (data) => api.post('/review', data);
export const getReviews = (limit = 50) => api.get('/reviews', { params: { limit } });

// Dashboard
export const getDashboardStats = () => api.get('/dashboard/stats');

// Responsible AI
export const getResponsibleAILog = () => api.get('/responsible-ai/log');

// Demo
export const getDemoCase = () => api.get('/demo/case');

// Health
export const getHealth = () => api.get('/health');

export default api;
