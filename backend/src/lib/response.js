export function sendResult(res, status, data, msg = 'ok') {
  res.status(status).json({
    code: status,
    msg,
    data,
  });
}
