/** Turns an Axios error into a message a person can read. */
export function getErrorMessage(error, fallback = 'Something went wrong') {
  if (!error.response) {
    return error.code === 'ECONNABORTED'
      ? 'The server took too long to respond. Please try again.'
      : 'Cannot reach the server. Check your connection or that the API is running.';
  }
  return error.response.data?.message || fallback;
}

/** Field errors from a 400 response as { field: message }, for showing next to form inputs. */
export function getFieldErrors(error) {
  const list = error.response?.data?.errors || [];
  return Object.fromEntries(list.map((e) => [e.field, e.message]));
}
