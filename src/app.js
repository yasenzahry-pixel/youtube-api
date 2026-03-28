const express = require('express');
const routes = require('./routes');
const HttpError = require('./utils/httpError');

function createApp() {
  const app = express();

  app.use(express.json({ limit: '1mb' }));
  app.use(routes);

  app.use((req, res, next) => {
    next(new HttpError(404, 'Route not found.'));
  });

  app.use((error, req, res, next) => {
    const status = error.status || 500;
    const payload = {
      error: error.message || 'Internal Server Error',
    };

    if (error.details) {
      payload.details = error.details;
    }

    if (status >= 500) {
      console.error(error);
    }

    res.status(status).json(payload);
  });

  return app;
}

module.exports = createApp;
