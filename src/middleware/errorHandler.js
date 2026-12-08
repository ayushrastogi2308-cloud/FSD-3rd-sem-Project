function notFound(request, response) {
  response.status(404).json({ message: 'API endpoint not found.' });
}

function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Request body must contain valid JSON.' });
  }
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return response.status(400).json({ message: 'The submitted data is invalid.' });
  }
  if (error.code === 11000) {
    return response.status(409).json({ message: 'A record with these details already exists.' });
  }
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return response.status(error.status).json({ message: error.message });
  }
  if (Number.isInteger(error.status) && error.status >= 500 && error.status < 600) {
    return response.status(error.status).json({ message: error.message });
  }

  console.error(error);
  return response.status(500).json({ message: 'The server could not complete the request.' });
}

module.exports = { notFound, errorHandler };
