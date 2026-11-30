/**
 * Chave do token de sessão no `localStorage`.
 *
 * Compartilhada entre o cliente HTTP (que injeta o header) e o contexto de
 * autenticação (que restaura e limpa a sessão): uma divergência entre as duas
 * cópias fazia o token "sumir" só para um dos lados.
 */
export const AUTH_TOKEN_STORAGE_KEY = '@FinanceTracker:token';
