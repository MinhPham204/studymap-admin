export const API_GATEWAY_BASE_URL =
  process.env.NEXT_PUBLIC_PROFILE_BASE_URL?.replace(/\/$/, '') ||
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ||
  'http://localhost:8090';
