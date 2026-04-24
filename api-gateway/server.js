const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const app = express();

const API_PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'shared-secret';

app.use(cors());
app.use(express.json());

function verifyJwt(req, res, next) {
  if (req.method === 'OPTIONS') return next();
  if (req.path === '/login' || req.path === '/register') return next();
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

const serviceRoutes = {
  user: 'http://localhost:5001',
  career: 'http://localhost:5002',
  skill: 'http://localhost:5003',
  roadmap: 'http://localhost:5004',
  content: 'http://localhost:5005',
  progress: 'http://localhost:5006',
};

async function proxyRequest(req, res, targetUrl) {
  try {
    const forwardUrl = new URL(req.url || '/', targetUrl);

    const forwardHeaders = { ...req.headers };
    delete forwardHeaders['content-length'];
    delete forwardHeaders['host'];
    delete forwardHeaders['connection'];

    const hasBody = !['GET', 'HEAD'].includes(req.method) && req.body !== undefined && req.body !== null && Object.keys(req.body).length > 0;
    const init = {
      method: req.method,
      headers: forwardHeaders,
      body: hasBody ? JSON.stringify(req.body) : undefined,
    };

    const response = await fetch(forwardUrl, init);
    const contentType = response.headers.get('content-type');
    if (contentType) res.setHeader('content-type', contentType);
    res.status(response.status).send(await response.text());
  } catch (err) {
    res.status(500).json({ message: 'Gateway proxy error', error: err.message, cause: err.cause?.message });
  }
}

Object.entries(serviceRoutes).forEach(([name, url]) => {
  app.use(`/api/${name}`, verifyJwt, (req, res) => proxyRequest(req, res, url));
});

app.listen(API_PORT, () => {
  console.log(`API Gateway running on port ${API_PORT}`);
});
