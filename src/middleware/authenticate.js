const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function authenticate(request, response, next) {
  const authorization = request.get('authorization') || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return response.status(401).json({ message: 'Please sign in to continue.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('tokenVersion');
    if (!user || payload.version !== user.tokenVersion) {
      return response.status(401).json({ message: 'Your session has expired or is invalid. Please sign in again.' });
    }
    request.userId = payload.sub;
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return response.status(401).json({ message: 'Your session has expired or is invalid. Please sign in again.' });
    }
    return next(error);
  }
}

module.exports = authenticate;
