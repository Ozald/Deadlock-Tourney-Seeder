const DEFAULT_API_BASE_URL = 'https://7ezegvpsd34npvs6r7v7crkbne0psley.lambda-url.us-east-1.on.aws';

export const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '');
