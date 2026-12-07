const DEFAULT_TIMEOUT_MS = 15000;

/**
 * Error khusus untuk kegagalan komunikasi dengan layanan Python AI Chatbot.
 */
class ChatbotServiceError extends Error {
  /**
   * @param {string} message - Pesan error ringkas tanpa data sensitif.
   * @param {{ code?: string, statusCode?: number }} [options]
   */
  constructor(message, { code = 'UPSTREAM_ERROR', statusCode } = {}) {
    super(message);
    this.name = 'ChatbotServiceError';
    this.code = code;
    if (statusCode !== undefined) {
      this.statusCode = statusCode;
    }
  }
}

/**
 * Membaca konfigurasi layanan AI Chatbot secara dinamis dari environment variables.
 * @returns {{ baseUrl: string, serviceSecret: string, timeoutMs: number }}
 */
const getConfig = () => {
  const baseUrl = (process.env.CHATBOT_API_URL || '').trim().replace(/\/+$/, '');
  const serviceSecret = (process.env.CHATBOT_SERVICE_SECRET || '').trim();
  const parsedTimeout = parseInt(process.env.CHATBOT_TIMEOUT_MS, 10);
  const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : DEFAULT_TIMEOUT_MS;

  return { baseUrl, serviceSecret, timeoutMs };
};

/**
 * Menjalankan fetch dengan AbortController timeout yang selalu dibersihkan di blok finally.
 * @param {string} url
 * @param {RequestInit} options
 * @param {number} timeoutMs
 * @returns {Promise<Response>}
 */
const fetchWithTimeout = async (url, options, timeoutMs) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new ChatbotServiceError('Permintaan ke layanan AI timeout', { code: 'TIMEOUT' });
    }
    throw new ChatbotServiceError('Gagal menghubungi layanan AI', { code: 'NETWORK_ERROR' });
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Mengirim pesan pelanggan ke endpoint POST /chat pada layanan Python AI Chatbot.
 * @param {string} message - Pesan yang sudah divalidasi dan di-trim (1-500 karakter).
 * @returns {Promise<{
 *   reply: string,
 *   intent: string|null,
 *   confidence: number|null,
 *   confident: boolean,
 *   items: Array<{ nama: string, harga: number }>,
 *   source: string
 * }>}
 */
const sendChatMessage = async (message) => {
  const { baseUrl, serviceSecret, timeoutMs } = getConfig();

  if (!baseUrl || !serviceSecret) {
    throw new ChatbotServiceError('Konfigurasi chatbot belum lengkap', { code: 'CONFIG_ERROR' });
  }

  const response = await fetchWithTimeout(
    `${baseUrl}/chat`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-service-secret': serviceSecret,
      },
      body: JSON.stringify({ message }),
    },
    timeoutMs
  );

  if (!response.ok) {
    if (response.status === 422) {
      throw new ChatbotServiceError('Pesan tidak valid untuk diproses layanan AI.', {
        code: 'VALIDATION_ERROR',
        statusCode: 422,
      });
    }
    throw new ChatbotServiceError(`Layanan AI merespons dengan status ${response.status}`, {
      code: 'UPSTREAM_ERROR',
      statusCode: response.status,
    });
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ChatbotServiceError('Respons layanan AI tidak valid', { code: 'INVALID_RESPONSE' });
  }

  if (!data || typeof data.reply !== 'string' || data.reply.trim().length === 0) {
    throw new ChatbotServiceError('Respons layanan AI tidak memuat balasan yang valid', {
      code: 'INVALID_RESPONSE',
    });
  }

  return {
    reply: data.reply,
    intent: data.intent ?? null,
    confidence: typeof data.confidence === 'number' ? data.confidence : null,
    confident: Boolean(data.confident),
    items: Array.isArray(data.items) ? data.items : [],
    source: data.source || 'fallback',
  };
};

/**
 * Memeriksa status kesehatan layanan Python AI Chatbot melalui GET /health (tanpa auth).
 * @returns {Promise<{ reachable: boolean, statusCode: number, service: object }>}
 */
const checkChatbotHealth = async () => {
  const { baseUrl, timeoutMs } = getConfig();

  if (!baseUrl) {
    throw new ChatbotServiceError('CHATBOT_API_URL belum dikonfigurasi', { code: 'CONFIG_ERROR' });
  }

  const response = await fetchWithTimeout(`${baseUrl}/health`, { method: 'GET' }, timeoutMs);

  if (!response.ok) {
    throw new ChatbotServiceError(`Health check AI gagal (${response.status})`, {
      code: 'UPSTREAM_ERROR',
      statusCode: response.status,
    });
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ChatbotServiceError('Respons health check AI tidak valid', { code: 'INVALID_RESPONSE' });
  }

  return {
    reachable: true,
    statusCode: response.status,
    service: data,
  };
};

module.exports = {
  sendChatMessage,
  checkChatbotHealth,
  ChatbotServiceError,
};
