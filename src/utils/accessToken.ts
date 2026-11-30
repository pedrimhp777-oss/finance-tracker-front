export const ACCESS_TOKEN_PARAM = 'access_token';

const naoVazio = (valor: string | null | undefined): string | null => {
  const limpo = valor?.trim();
  return limpo ? limpo : null;
};

const semCerquilha = (hash: string): string => hash.replace(/^#/, '');

const removerParametro = (bruto: string, chave: string): string =>
  bruto
    .split('&')
    .filter((par) => par !== '' && par.split('=')[0] !== chave)
    .join('&');

export function readAccessToken(location: Location = window.location): string | null {
  const doFragmento = naoVazio(
    new URLSearchParams(semCerquilha(location.hash)).get(ACCESS_TOKEN_PARAM),
  );
  if (doFragmento) return doFragmento;

  return naoVazio(new URLSearchParams(location.search).get(ACCESS_TOKEN_PARAM));
}

export function clearAccessTokenFromUrl(): void {
  if (typeof window === 'undefined') return;

  const { pathname, search, hash } = window.location;

  const query = removerParametro(search.replace(/^\?/, ''), ACCESS_TOKEN_PARAM);
  const fragmento = removerParametro(semCerquilha(hash), ACCESS_TOKEN_PARAM);

  window.history.replaceState(
    {},
    '',
    `${pathname}${query ? `?${query}` : ''}${fragmento ? `#${fragmento}` : ''}`,
  );
}