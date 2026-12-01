interface Env {
  BACKEND_URL: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const backendUrl = context.env.BACKEND_URL || 'https://ministry-backend.ministry-sys.workers.dev';
  const targetUrl = backendUrl + url.pathname + url.search;

  const response = await fetch(targetUrl, {
    method: context.request.method,
    headers: context.request.headers,
    body: context.request.method !== 'GET' && context.request.method !== 'HEAD' ? context.request.body : undefined,
    redirect: 'manual',
  });

  const newHeaders = new Headers(response.headers);
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) {
    newHeaders.set('set-cookie', setCookie
      .replace(/;\s*Domain=[^;]*/gi, '')
      .replace(/;\s*SameSite=None/gi, '; SameSite=Lax')
    );
  }

  return new Response(response.body, {
    status: response.status,
    headers: newHeaders,
  });
};
