export const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

// Only the app's own pages may call these routes, so others can't use up the free quotas.
// A browser always sends Origin on a POST.
export const isSameOrigin = (req) => {
  const { origin } = req.headers;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};
